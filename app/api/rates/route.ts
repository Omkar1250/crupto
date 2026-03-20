import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/mysql";
import { rateLimit, getClientIp } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "rates", { max: 30, windowMs: 60_000 });
  if (!allowed) return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429 });
  try {
    const settings = await getSettings();
    return NextResponse.json({
      success: true,
      data: {
        rates:          settings.rates,
        buyEnabled:     settings.buyEnabled,
        sellEnabled:    settings.sellEnabled,
        paymentDisplay: settings.paymentDisplay,
      },
    });
  } catch (error) {
    console.error("rates error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch rates" }, { status: 500 });
  }
}
