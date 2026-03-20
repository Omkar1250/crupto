import { NextRequest, NextResponse } from "next/server";
import { verifyAdminPassword, setAdminSession, clearAdminSession, isAdminAuthenticated } from "@/lib/auth";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);

  // Strict: 5 attempts per 5 minutes, then blocked for 15 minutes
  const { allowed } = rateLimit(ip, "adminLogin", {
    max: 5, windowMs: 5 * 60_000, blockMs: 15 * 60_000,
  });

  if (!allowed) {
    // Generic message — don't reveal lockout details
    return NextResponse.json(
      { success: false, error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { password } = body;

    if (!password || typeof password !== "string") {
      return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
    }

    // Add artificial delay to slow brute force (50–150ms jitter)
    await new Promise(r => setTimeout(r, 50 + Math.random() * 100));

    if (!verifyAdminPassword(password)) {
      return NextResponse.json({ success: false, error: "Invalid password" }, { status: 401 });
    }

    await setAdminSession();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearAdminSession();
  return NextResponse.json({ success: true });
}

export async function GET() {
  const ok = await isAdminAuthenticated();
  return NextResponse.json({ authenticated: ok });
}
