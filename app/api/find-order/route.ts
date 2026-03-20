import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { sanitizeString } from "@/lib/orderUtils";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "findOrder", { max: 15, windowMs: 60_000 });
  if (!allowed) return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429 });

  const txId = req.nextUrl.searchParams.get("txId")?.trim();
  if (!txId || txId.length < 3) {
    return NextResponse.json({ success: false, error: "Transaction ID is required" }, { status: 400 });
  }

  try {
    const rows = await query<{ order_id: string; type: string }>(
      "SELECT order_id, type FROM orders WHERE tx_id = ? LIMIT 1",
      [sanitizeString(txId)]
    );
    if (!rows.length) {
      return NextResponse.json({ success: false, error: "No order found for this transaction ID" });
    }
    return NextResponse.json({ success: true, data: { orderId: rows[0].order_id, type: rows[0].type } });
  } catch {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
