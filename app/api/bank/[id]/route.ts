import { NextRequest, NextResponse } from "next/server";
import { deleteBankDetails } from "@/lib/mysql";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    await deleteBankDetails(params.id);
    return NextResponse.json({ success: true, message: "Bank details deleted" });
  } catch {
    return NextResponse.json({ success: false, error: "Failed to delete" }, { status: 500 });
  }
}
