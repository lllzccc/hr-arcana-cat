import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, message: "请先登录后再继续。" },
      { status: 401 }
    );
  }

  return NextResponse.json({ ok: true, user });
}
