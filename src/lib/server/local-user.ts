import type { CurrentUser, UserRole } from "@/lib/auth-types";
import { toPublicUser } from "./auth";
import { getDb } from "./db";

export const LOCAL_GAME_USER_ID = "demo-admin";

type LocalUserRow = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  lastLoginAt: string | null;
};

export function getLocalGameUser(): CurrentUser {
  const row = getDb()
    .prepare("SELECT id, email, name, role, last_login_at as lastLoginAt FROM users WHERE id = ?")
    .get(LOCAL_GAME_USER_ID) as LocalUserRow | undefined;
  if (!row) throw new Error("本地演示用户未初始化。");
  return toPublicUser(row);
}

export class LocalGameAdminError extends Error {
  status = 403;

  constructor(message = "本地管理员权限校验失败，无法执行该操作。") {
    super(message);
    this.name = "LocalGameAdminError";
  }
}

/**
 * Enforces the local single-user boundary for `/api/game/**` routes: the
 * server always resolves and checks the role of its own fixed
 * `demo-admin` user, never a client-supplied identity or cookie/session.
 * This is intentionally independent of the cookie-session auth used by the
 * legacy `/api/config/ai` route (`requireUser` + `requireRole`), which
 * authenticates whichever account is currently logged in.
 */
export function requireLocalGameAdmin(): CurrentUser {
  const user = getLocalGameUser();
  if (user.role !== "admin") {
    throw new LocalGameAdminError("本地演示账号不是管理员，无法执行该操作。");
  }
  return user;
}
