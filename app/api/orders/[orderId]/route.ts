import { NextRequest, NextResponse } from "next/server";
import { getOrderById } from "@/lib/mysql";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function GET(
  req: NextRequest,
  { params }: { params: { orderId: string } }
) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "getOrder", { max: 20, windowMs: 60_000 });
  if (!allowed) {
    return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429 });
  }

  try {
    const { orderId } = params;
    if (!orderId || !/^ORD-[A-Z0-9]{8}$/.test(orderId)) {
      return NextResponse.json({ success: false, error: "Invalid order ID format" }, { status: 400 });
    }

    const order = await getOrderById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    // Redact sensitive admin screenshots from public API
    const publicOrder = { ...order, adminScreenshot: undefined };

    return NextResponse.json({ success: true, data: publicOrder });
  } catch (error) {
    console.error("getOrder error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
