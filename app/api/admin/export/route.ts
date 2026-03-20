import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getPool } from "@/lib/db";
import type { CryptoSymbol, NetworkType, OrderStatus } from "@/types";

function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = String(v ?? "").replace(/"/g, '""');
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s}"` : s;
  };
  return [headers.join(","), ...rows.map(r => headers.map(h => escape(r[h])).join(","))].join("\n");
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth) return auth;

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status") || "all";
  const typeFilter   = searchParams.get("type")   || "all";
  const from         = searchParams.get("from");
  const to           = searchParams.get("to");

  try {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (statusFilter !== "all") { conditions.push("status = ?"); params.push(statusFilter); }
    if (typeFilter   !== "all") { conditions.push("type = ?");   params.push(typeFilter);   }
    if (from) { conditions.push("created_at >= ?"); params.push(from + " 00:00:00"); }
    if (to)   { conditions.push("created_at <= ?"); params.push(to   + " 23:59:59"); }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const pool  = getPool();
    const [rows] = await pool.execute(
      `SELECT order_id,type,crypto,crypto_amount,inr_amount,rate,network,status,name,email,mobile,tx_id,wallet_address,bank_name,account_number,ifsc,upi_id,admin_message,admin_tx_id,created_at,updated_at FROM orders ${where} ORDER BY created_at DESC`,
      params
    ) as [Record<string, unknown>[], unknown];

    const csv = toCSV(rows as Record<string, unknown>[]);
    const filename = `orders_${statusFilter}_${new Date().toISOString().slice(0,10)}.csv`;

    return new NextResponse(csv, {
      headers: {
        "Content-Type":        "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("export error:", error);
    return NextResponse.json({ success: false, error: "Export failed" }, { status: 500 });
  }
}
