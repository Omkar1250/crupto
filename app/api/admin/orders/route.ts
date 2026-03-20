import { NextRequest, NextResponse } from "next/server";
import { updateOrderRow } from "@/lib/mysql";
import { getPool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import type { AdminUpdatePayload, Order, CryptoSymbol, NetworkType, OrderStatus } from "@/types";

function rowToOrder(row: Record<string, unknown>): Order {
  return {
    orderId:         String(row.order_id         ?? ""),
    type:            (row.type as "buy" | "sell") ?? "buy",
    crypto:          (row.crypto as CryptoSymbol) ?? "USDT",
    cryptoAmount:    Number(row.crypto_amount     ?? 0),
    inrAmount:       Number(row.inr_amount        ?? 0),
    rate:            Number(row.rate              ?? 0),
    network:         (row.network as NetworkType) ?? "TRC20",
    status:          (row.status as OrderStatus)  ?? "pending",
    name:            String(row.name              ?? ""),
    email:           String(row.email             ?? ""),
    mobile:          String(row.mobile            ?? ""),
    txId:            String(row.tx_id             ?? ""),
    walletAddress:   row.wallet_address    ? String(row.wallet_address)   : undefined,
    screenshotUrl:   row.screenshot_url    ? String(row.screenshot_url)   : undefined,
    bankName:        row.bank_name         ? String(row.bank_name)        : undefined,
    accountNumber:   row.account_number    ? String(row.account_number)   : undefined,
    ifsc:            row.ifsc              ? String(row.ifsc)             : undefined,
    upiId:           row.upi_id            ? String(row.upi_id)           : undefined,
    adminMessage:    row.admin_message     ? String(row.admin_message)    : undefined,
    adminTxId:       row.admin_tx_id       ? String(row.admin_tx_id)      : undefined,
    adminScreenshot: row.admin_screenshot  ? String(row.admin_screenshot) : undefined,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at ?? ""),
    updatedAt: row.updated_at instanceof Date
      ? row.updated_at.toISOString()
      : String(row.updated_at ?? ""),
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const type   = searchParams.get("type");
    const search = searchParams.get("search");
    // Interpolate LIMIT directly — mysql2 prepared statements reject integer LIMIT params
    const limit  = Math.min(parseInt(searchParams.get("limit") ?? "500"), 1000);

    const conditions: string[] = [];
    const params: unknown[]    = [];

    if (status && ["pending","processing","completed","rejected"].includes(status)) {
      conditions.push("status = ?");
      params.push(status);
    }
    if (type && ["buy","sell"].includes(type)) {
      conditions.push("type = ?");
      params.push(type);
    }
    if (search) {
      conditions.push("(order_id LIKE ? OR name LIKE ? OR email LIKE ? OR tx_id LIKE ?)");
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    // LIMIT is a safe integer we control — safe to interpolate directly
    const sql = `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT ${limit}`;

    const pool = getPool();
    const [rows] = await pool.execute(sql, params);

    return NextResponse.json({ success: true, data: (rows as Record<string, unknown>[]).map(rowToOrder) });
  } catch (error) {
    console.error("admin orders GET error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;

  try {
    const body: AdminUpdatePayload = await req.json();
    const { orderId, status, adminMessage, adminTxId, adminScreenshot } = body;

    if (!orderId || !status) {
      return NextResponse.json({ success: false, error: "orderId and status required" }, { status: 400 });
    }
    if (!["pending","processing","completed","rejected"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid status" }, { status: 400 });
    }

    const updated = await updateOrderRow(orderId, { status, adminMessage, adminTxId, adminScreenshot });
    if (!updated) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Order updated" });
  } catch (error) {
    console.error("admin orders PATCH error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
