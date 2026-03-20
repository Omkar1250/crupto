import { NextResponse } from "next/server";
import { testConnection } from "@/lib/db";

export async function GET() {
  const dbOk = await testConnection();
  return NextResponse.json(
    {
      status: dbOk ? "ok" : "degraded",
      db:     dbOk ? "connected" : "unreachable",
      ts:     new Date().toISOString(),
    },
    { status: dbOk ? 200 : 503 }
  );
}
