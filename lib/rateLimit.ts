// ── Rate Limiter ──────────────────────────────────────────────────────────────
// In-memory per process. For multi-instance production, replace with Redis/Upstash.

interface Entry { count: number; resetAt: number; blockedUntil?: number }
const store = new Map<string, Entry>();

// Clean up expired entries every 5 minutes to prevent memory leak
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store.entries()) {
      if (now > v.resetAt && (!v.blockedUntil || now > v.blockedUntil)) {
        store.delete(k);
      }
    }
  }, 5 * 60_000).unref?.();
}

export interface RateLimitResult {
  allowed:   boolean;
  remaining: number;
  resetAt:   number;
}

export function rateLimit(
  ip: string,
  key: string,
  opts: { max?: number; windowMs?: number; blockMs?: number } = {}
): RateLimitResult {
  const max      = opts.max      ?? 20;
  const windowMs = opts.windowMs ?? 60_000;
  const blockMs  = opts.blockMs  ?? 0;   // extra block time after limit hit
  const mapKey   = `${ip}:${key}`;
  const now      = Date.now();

  const entry = store.get(mapKey);

  // Currently blocked
  if (entry?.blockedUntil && now < entry.blockedUntil) {
    return { allowed: false, remaining: 0, resetAt: entry.blockedUntil };
  }

  if (!entry || now > entry.resetAt) {
    store.set(mapKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: max - 1, resetAt: now + windowMs };
  }

  if (entry.count >= max) {
    // Apply extra block if configured
    if (blockMs > 0) entry.blockedUntil = now + blockMs;
    return { allowed: false, remaining: 0, resetAt: entry.blockedUntil ?? entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: max - entry.count, resetAt: entry.resetAt };
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||    // Cloudflare
    req.headers.get("x-vercel-forwarded-for") || // Vercel
    "unknown"
  );
}
