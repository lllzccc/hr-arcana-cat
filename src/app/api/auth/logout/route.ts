import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  clearSessionCookieOptions,
  destroySession,
  getCurrentUser,
  writeAuditLog
} from "@/lib/server/auth";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value ?? null;
  const user = await getCurrentUser();

  if (user) {
    writeAuditLog({
      userId: user.id,
      action: "auth.logout",
      targetType: "user",
      targetId: user.id,
      message: "退出本地工作台。"
    });
  }

  destroySession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", clearSessionCookieOptions());
  return response;
}
