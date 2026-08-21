import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";

export const runtime = "nodejs";

export function GET() {
  getDb();

  return NextResponse.json({
    ok: true,
    service: "HR HACKATHON",
    time: new Date().toISOString()
  });
}
