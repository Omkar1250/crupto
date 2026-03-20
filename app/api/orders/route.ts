import { NextRequest, NextResponse } from "next/server";
import {
  generateOrderId, calculateInr, validateEmail, validateMobile,
  validateCrypto, validateNetwork, sanitizeString,
} from "@/lib/orderUtils";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { getSettings, appendOrder, orderTxIdExists } from "@/lib/mysql";
import type { CreateBuyOrderPayload, CreateSellOrderPayload, Order } from "@/types";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const { allowed } = rateLimit(ip, "createOrder", { max: 5, windowMs: 60_000 });
  if (!allowed) {
    return NextResponse.json({ success: false, error: "Too many requests. Please wait." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const { type, ...payload } = body;

    if (!["buy", "sell"].includes(type)) {
      return NextResponse.json({ success: false, error: "Invalid order type" }, { status: 400 });
    }

    const p = payload as CreateBuyOrderPayload & CreateSellOrderPayload;

    if (!validateCrypto(p.crypto))
      return NextResponse.json({ success: false, error: "Invalid crypto" }, { status: 400 });
    if (!validateNetwork(p.network))
      return NextResponse.json({ success: false, error: "Invalid network" }, { status: 400 });
    if (!p.cryptoAmount || p.cryptoAmount <= 0)
      return NextResponse.json({ success: false, error: "Invalid amount" }, { status: 400 });
    if (!validateEmail(p.email))
      return NextResponse.json({ success: false, error: "Invalid email address" }, { status: 400 });
    if (!validateMobile(p.mobile))
      return NextResponse.json({ success: false, error: "Invalid mobile number" }, { status: 400 });
    if (!p.name?.trim())
      return NextResponse.json({ success: false, error: "Name is required" }, { status: 400 });
    if (!p.txId?.trim())
      return NextResponse.json({ success: false, error: "Transaction ID is required" }, { status: 400 });
    if (type === "buy" && !p.walletAddress?.trim())
      return NextResponse.json({ success: false, error: "Wallet address is required" }, { status: 400 });
    if (type === "sell" && !p.bankName && !p.upiId)
      return NextResponse.json({ success: false, error: "Bank details or UPI ID is required" }, { status: 400 });

    // Duplicate txId check — single indexed query, much faster than getAllOrders()
    const duplicate = await orderTxIdExists(p.txId.trim());
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: "This transaction ID has already been submitted" },
        { status: 409 }
      );
    }

    const settings = await getSettings();

    // Check global toggles
    if (settings.maintenanceMode)
      return NextResponse.json({ success: false, error: "Platform is under maintenance. Please try again later." }, { status: 503 });
    if (type === "buy" && !settings.buyEnabled)
      return NextResponse.json({ success: false, error: "Buy orders are currently disabled." }, { status: 503 });
    if (type === "sell" && !settings.sellEnabled)
      return NextResponse.json({ success: false, error: "Sell orders are currently disabled." }, { status: 503 });

    // Check per-coin toggles
    const rateObj = settings.rates.find((r) => r.crypto === p.crypto);
    if (type === "buy" && !rateObj?.buyActive)
      return NextResponse.json({ success: false, error: "Buying " + p.crypto + " is currently disabled." }, { status: 503 });
    if (type === "sell" && !rateObj?.sellActive)
      return NextResponse.json({ success: false, error: "Selling " + p.crypto + " is currently disabled." }, { status: 503 });

    const rate = type === "buy" ? (rateObj?.buyRate ?? 0) : (rateObj?.sellRate ?? 0);
    const inrAmount = calculateInr(p.cryptoAmount, rate);

    const orderId = generateOrderId();
    const now = new Date().toISOString();

    const order: Order = {
      orderId,
      type,
      crypto: p.crypto,
      cryptoAmount: p.cryptoAmount,
      inrAmount,
      rate,
      network: p.network,
      status: "pending",
      name:          sanitizeString(p.name),
      email:         sanitizeString(p.email),
      mobile:        sanitizeString(p.mobile),
      txId:          sanitizeString(p.txId),
      walletAddress: p.walletAddress  ? sanitizeString(p.walletAddress)  : undefined,
      screenshotUrl: p.screenshot || undefined,
      bankName:      p.bankName      ? sanitizeString(p.bankName)      : undefined,
      accountNumber: p.accountNumber ? sanitizeString(p.accountNumber) : undefined,
      ifsc:          p.ifsc          ? sanitizeString(p.ifsc)          : undefined,
      upiId:         p.upiId         ? sanitizeString(p.upiId)         : undefined,
      createdAt: now,
      updatedAt: now,
    };

    await appendOrder(order);

    return NextResponse.json({ success: true, data: { orderId, order } }, { status: 201 });
  } catch (error) {
    console.error("createOrder error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}


// import { NextRequest, NextResponse } from "next/server";
// import {
//   generateOrderId, calculateInr, validateEmail, validateMobile,
//   validateCrypto, validateNetwork, sanitizeString,
// } from "@/lib/orderUtils";
// import { rateLimit, getClientIp } from "@/lib/rateLimit";
// import { getSettings, appendOrder, orderTxIdExists } from "@/lib/mysql";
// import type { CreateBuyOrderPayload, CreateSellOrderPayload, Order } from "@/types";

// export async function POST(req: NextRequest) {
//   const ip = getClientIp(req);
//   const { allowed } = rateLimit(ip, "createOrder", { max: 5, windowMs: 60_000 });
//   if (!allowed) {
//     return NextResponse.json({ success: false, error: "Too many requests. Please wait." }, { status: 429 });
//   }

//   try {
//     const body = await req.json();
//     const { type, ...payload } = body;

//     if (!["buy", "sell"].includes(type)) {
//       return NextResponse.json({ success: false, error: "Invalid order type" }, { status: 400 });
//     }

//     const p = payload as CreateBuyOrderPayload & CreateSellOrderPayload;

//     if (!validateCrypto(p.crypto))
//       return NextResponse.json({ success: false, error: "Invalid crypto" }, { status: 400 });
//     if (!validateNetwork(p.network))
//       return NextResponse.json({ success: false, error: "Invalid network" }, { status: 400 });
//     if (!p.cryptoAmount || p.cryptoAmount <= 0)
//       return NextResponse.json({ success: false, error: "Invalid amount" }, { status: 400 });
//     if (!validateEmail(p.email))
//       return NextResponse.json({ success: false, error: "Invalid email address" }, { status: 400 });
//     if (!validateMobile(p.mobile))
//       return NextResponse.json({ success: false, error: "Invalid mobile number" }, { status: 400 });
//     if (!p.name?.trim())
//       return NextResponse.json({ success: false, error: "Name is required" }, { status: 400 });
//     if (!p.txId?.trim())
//       return NextResponse.json({ success: false, error: "Transaction ID is required" }, { status: 400 });
//     if (type === "buy" && !p.walletAddress?.trim())
//       return NextResponse.json({ success: false, error: "Wallet address is required" }, { status: 400 });
//     if (type === "sell" && !p.bankName && !p.upiId)
//       return NextResponse.json({ success: false, error: "Bank details or UPI ID is required" }, { status: 400 });

//     // Duplicate txId check — single indexed query, much faster than getAllOrders()
//     const duplicate = await orderTxIdExists(p.txId.trim());
//     if (duplicate) {
//       return NextResponse.json(
//         { success: false, error: "This transaction ID has already been submitted" },
//         { status: 409 }
//       );
//     }

//     const settings = await getSettings();
//     const rateObj = settings.rates.find((r) => r.crypto === p.crypto);
//     const rate = type === "buy" ? (rateObj?.buyRate ?? 0) : (rateObj?.sellRate ?? 0);
//     const inrAmount = calculateInr(p.cryptoAmount, rate);

//     const orderId = generateOrderId();
//     const now = new Date().toISOString();

//     const order: Order = {
//       orderId,
//       type,
//       crypto: p.crypto,
//       cryptoAmount: p.cryptoAmount,
//       inrAmount,
//       rate,
//       network: p.network,
//       status: "pending",
//       name:          sanitizeString(p.name),
//       email:         sanitizeString(p.email),
//       mobile:        sanitizeString(p.mobile),
//       txId:          sanitizeString(p.txId),
//       walletAddress: p.walletAddress  ? sanitizeString(p.walletAddress)  : undefined,
//       screenshotUrl: p.screenshot || undefined,
//       bankName:      p.bankName      ? sanitizeString(p.bankName)      : undefined,
//       accountNumber: p.accountNumber ? sanitizeString(p.accountNumber) : undefined,
//       ifsc:          p.ifsc          ? sanitizeString(p.ifsc)          : undefined,
//       upiId:         p.upiId         ? sanitizeString(p.upiId)         : undefined,
//       createdAt: now,
//       updatedAt: now,
//     };

//     await appendOrder(order);

//     return NextResponse.json({ success: true, data: { orderId, order } }, { status: 201 });
//   } catch (error) {
//     console.error("createOrder error:", error);
//     return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
//   }
// }
