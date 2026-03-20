import { NextRequest, NextResponse } from "next/server";
import { orderTxIdExists } from "@/lib/mysql";
import { sanitizeString } from "@/lib/orderUtils";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "checkTxId", { max: 30, windowMs: 60_000 });
  if (!allowed) return NextResponse.json({ exists: false }, { status: 429 });

  const txId = req.nextUrl.searchParams.get("txId")?.trim();
  if (!txId || txId.length < 3) return NextResponse.json({ exists: false });

  try {
    const exists = await orderTxIdExists(sanitizeString(txId));
    return NextResponse.json({ exists });
  } catch {
    return NextResponse.json({ exists: false });
  }
}
