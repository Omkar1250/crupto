import { NextRequest, NextResponse } from "next/server";
import { getWalletForCryptoNetwork, getWallets, appendWallet } from "@/lib/mysql";
import { validateCrypto, validateNetwork } from "@/lib/orderUtils";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const crypto = searchParams.get("crypto");
  const network = searchParams.get("network");
  const all = searchParams.get("all");

  try {
    if (all === "true") {
      const auth = await requireAdmin();
      if (auth) return auth;
      const wallets = await getWallets();
      return NextResponse.json({ success: true, data: wallets });
    }

    if (!crypto || !network) {
      return NextResponse.json({ success: false, error: "crypto and network params required" }, { status: 400 });
    }
    if (!validateCrypto(crypto) || !validateNetwork(network)) {
      return NextResponse.json({ success: false, error: "Invalid crypto or network" }, { status: 400 });
    }

    const wallet = await getWalletForCryptoNetwork(crypto as any, network as any);
    if (!wallet) {
      return NextResponse.json({ success: false, error: "No wallet configured for this pair" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { address: wallet.address, label: wallet.label } });
  } catch (error) {
    console.error("wallets error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;

  try {
    const body = await req.json();
    const { crypto, network, address, label } = body;

    if (!validateCrypto(crypto) || !validateNetwork(network) || !address?.trim()) {
      return NextResponse.json({ success: false, error: "Invalid wallet data" }, { status: 400 });
    }

    await appendWallet({ crypto, network, address: address.trim(), label: label || "", isActive: true });
    return NextResponse.json({ success: true, message: "Wallet added" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
