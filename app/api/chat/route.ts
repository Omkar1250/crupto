import { NextRequest, NextResponse } from "next/server";
import { getMessagesForOrder, appendMessage, getAllTickets } from "@/lib/mysql";
import { getOrderById } from "@/lib/mysql";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { sanitizeString } from "@/lib/orderUtils";
import { isAdminAuthenticated } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get("orderId");
  const all = searchParams.get("all");

  try {
    if (all === "true") {
      const isAdmin = await isAdminAuthenticated();
      if (!isAdmin) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
      const tickets = await getAllTickets();
      return NextResponse.json({ success: true, data: tickets });
    }

    if (!orderId) {
      return NextResponse.json({ success: false, error: "orderId required" }, { status: 400 });
    }

    // Verify order exists
    const order = await getOrderById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    const messages = await getMessagesForOrder(orderId);
    return NextResponse.json({ success: true, data: messages });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "chat", { max: 20, windowMs: 60_000 });
  if (!allowed) {
    return NextResponse.json({ success: false, error: "Too many messages" }, { status: 429 });
  }

  try {
    const { orderId, message, sender } = await req.json();

    if (!orderId || !message?.trim()) {
      return NextResponse.json({ success: false, error: "orderId and message required" }, { status: 400 });
    }

    // Validate sender
    const isAdmin = await isAdminAuthenticated();
    const resolvedSender = isAdmin ? "admin" : "user";

    // Verify order
    const order = await getOrderById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    const msg = await appendMessage({
      orderId,
      sender: resolvedSender,
      message: sanitizeString(message),
      timestamp: new Date().toISOString(),
      read: false,
    });

    return NextResponse.json({ success: true, data: msg }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
