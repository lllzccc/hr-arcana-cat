import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSession,
  sessionCookieOptions,
  toPublicUser,
  touchLastLogin,
  validateLogin,
  writeAuditLog
} from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };

  const email = body.email?.trim() ?? "";
  const password = body.password ?? "";
  const user = validateLogin(email, password);

  if (!user) {
    writeAuditLog({
      action: "auth.login",
      targetType: "user",
      targetId: email || null,
      status: "error",
      message: "登录失败：账号或密码不正确。"
    });
    return NextResponse.json(
      { ok: false, message: "演示账号或密码不正确。" },
      { status: 401 }
    );
  }

  const session = createSession(user.id);
  touchLastLogin(user.id);
  writeAuditLog({
    userId: user.id,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
    message: "登录本地工作台。"
  });
  const response = NextResponse.json({ ok: true, user: toPublicUser(user) });
  response.cookies.set(
    SESSION_COOKIE,
    session.token,
    sessionCookieOptions(session.expiresAt)
  );
  return response;
}
