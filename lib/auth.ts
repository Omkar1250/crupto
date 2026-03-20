import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const SESSION_KEY      = "admin_session";
const SESSION_DURATION = 8 * 60 * 60; // 8 hours

// ── Constant-time string comparison (prevents timing attacks) ─────────────────
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

// ── HMAC-SHA256 ──────────────────────────────────────────────────────────────
async function hmac(message: string): Promise<string> {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) throw new Error("ADMIN_PASSWORD not set");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Buffer.from(sig).toString("hex");
}

// ── Token format: admin:{timestamp}:{hmac} ───────────────────────────────────
export async function generateSessionToken(): Promise<string> {
  const ts      = Math.floor(Date.now() / 1000);
  const payload = `admin:${ts}`;
  const sig     = await hmac(payload);
  return `${payload}:${sig}`;
}

// ── Password verification (constant-time) ────────────────────────────────────
export function verifyAdminPassword(password: string): boolean {
  const stored = process.env.ADMIN_PASSWORD;
  if (!stored || !password) return false;
  // Minimum password length enforcement
  if (stored.length < 8) {
    console.warn("[SECURITY] ADMIN_PASSWORD is too short — minimum 8 characters");
  }
  return safeEqual(password, stored);
}

// ── Set session cookie ────────────────────────────────────────────────────────
export async function setAdminSession(): Promise<void> {
  const token      = await generateSessionToken();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_KEY, token, {
    httpOnly:  true,
    secure:    process.env.NODE_ENV === "production",
    sameSite:  "strict",
    maxAge:    SESSION_DURATION,
    path:      "/",
  });
}

// ── Verify session ────────────────────────────────────────────────────────────
export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token       = cookieStore.get(SESSION_KEY)?.value;
    if (!token) return false;

    const parts = token.split(":");
    if (parts.length !== 3) return false;

    const [prefix, ts, sig] = parts;
    if (prefix !== "admin") return false;

    const issued = parseInt(ts, 10);
    if (isNaN(issued)) return false;

    // Check expiry
    const now = Math.floor(Date.now() / 1000);
    if (now - issued > SESSION_DURATION) return false;
    // Reject tokens from the future (clock skew tolerance: 30s)
    if (issued > now + 30) return false;

    // Constant-time signature verification
    const expectedSig = await hmac(`admin:${ts}`);
    return safeEqual(sig, expectedSig);
  } catch {
    return false;
  }
}

// ── Guard for API routes ──────────────────────────────────────────────────────
export async function requireAdmin() {
  const ok = await isAdminAuthenticated();
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return null;
}

// ── Clear session ─────────────────────────────────────────────────────────────
export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_KEY);
}
