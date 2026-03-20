import { NextRequest, NextResponse } from "next/server";
import { getBankDetails, appendBankDetails } from "@/lib/mysql";
import { requireAdmin, isAdminAuthenticated } from "@/lib/auth";

export async function GET() {
  try {
    const banks  = await getBankDetails();
    const isAdmin = await isAdminAuthenticated();

    if (isAdmin) {
      // Admin gets full data including id and isActive
      return NextResponse.json({ success: true, data: banks });
    }

    // Public: only active banks, only safe fields (no id)
    return NextResponse.json({
      success: true,
      data: banks
        .filter(b => b.isActive)
        .map(b => ({
          bankName:      b.bankName,
          accountHolder: b.accountHolder,
          accountNumber: b.accountNumber,
          ifsc:          b.ifsc,
          upiId:         b.upiId,
          upiName:       b.upiName,
        })),
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Failed to fetch bank details" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    const { bankName, accountHolder, accountNumber, ifsc, upiId, upiName } = await req.json();
    if (!bankName?.trim() || !accountNumber?.trim() || !ifsc?.trim()) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }
    await appendBankDetails({
      bankName, accountHolder: accountHolder || "",
      accountNumber, ifsc,
      upiId: upiId || "", upiName: upiName || "", isActive: true,
    });
    return NextResponse.json({ success: true, message: "Bank added" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
