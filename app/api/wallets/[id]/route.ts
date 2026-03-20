import { NextRequest, NextResponse } from "next/server";
import { deleteWallet, toggleWallet } from "@/lib/mysql";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    await deleteWallet(params.id);
    return NextResponse.json({ success: true, message: "Wallet deleted" });
  } catch {
    return NextResponse.json({ success: false, error: "Failed to delete wallet" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin();
  if (auth) return auth;
  try {
    const { isActive } = await req.json();
    await toggleWallet(params.id, Boolean(isActive));
    return NextResponse.json({ success: true, message: "Wallet updated" });
  } catch {
    return NextResponse.json({ success: false, error: "Failed to update wallet" }, { status: 500 });
  }
}
