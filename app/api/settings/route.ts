import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSetting } from "@/lib/mysql";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    const settings = await getSettings();
    return NextResponse.json({ success: true, data: settings });
  } catch { return NextResponse.json({ success: false, error: "Failed to fetch settings" }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    const { updates } = await req.json();
    if (!Array.isArray(updates)) return NextResponse.json({ success: false, error: "updates array required" }, { status: 400 });
    for (const { key, value } of updates) await updateSetting(key, value);
    return NextResponse.json({ success: true, message: "Settings updated" });
  } catch { return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 }); }
}
