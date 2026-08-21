import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { CurrentUser, UserRole } from "@/lib/auth-types";
import { getDb } from "./db";
import { createSessionToken, hashSessionToken, verifyPassword } from "./security";

export const SESSION_COOKIE = "hr_hackathon_session";
const SESSION_DAYS = 7;

export class AuthError extends Error {
  status: number;

  constructor(message = "请先登录后再继续。", status = 401) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

type CookieOptions = {
  httpOnly: boolean;
  sameSite: "lax";
  path: string;
  expires?: Date;
  maxAge?: number;
};

type UserRecord = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string | null;
  passwordSalt: string | null;
  status: string;
  lastLoginAt: string | null;
};

type AuditInput = {
  userId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  status?: "success" | "error";
  message?: string | null;
};

export function toPublicUser(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  lastLoginAt?: string | null;
}): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    lastLoginAt: user.lastLoginAt ?? null
  };
}

export function sessionCookieOptions(expires: Date): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires
  };
}

export function clearSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0
  };
}

export function findUserByEmail(email: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT
        id,
        email,
        name,
        role,
        password_hash as passwordHash,
        password_salt as passwordSalt,
        status,
        last_login_at as lastLoginAt
       FROM users
       WHERE lower(email) = lower(?)`
    )
    .get(email) as UserRecord | undefined;
}

export function validateLogin(email: string, password: string) {
  const user = findUserByEmail(email);

  if (
    !user ||
    user.status !== "active" ||
    !user.passwordHash ||
    !user.passwordSalt ||
    !verifyPassword(password, user.passwordSalt, user.passwordHash)
  ) {
    return null;
  }

  return user;
}

export function createSession(userId: string) {
  const db = getDb();
  const token = createSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now.toISOString());
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(randomUUID(), userId, tokenHash, expiresAt.toISOString(), now.toISOString());

  return { token, expiresAt };
}

export function destroySession(token?: string | null) {
  if (!token) return;

  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(token));
}

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentUser() {
  const token = await getSessionToken();
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT
        users.id,
        users.email,
        users.name,
        users.role,
        users.last_login_at as lastLoginAt
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?
         AND sessions.expires_at > ?
         AND users.status = 'active'`
    )
    .get(hashSessionToken(token), new Date().toISOString()) as CurrentUser | undefined;

  return row ? toPublicUser(row) : null;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    throw new AuthError();
  }

  return user;
}

export function requireRole(user: CurrentUser, role: UserRole) {
  if (user.role !== role) {
    throw new AuthError("当前账号没有执行该操作的权限。", 403);
  }
}

export function writeAuditLog({
  userId = null,
  action,
  targetType = null,
  targetId = null,
  status = "success",
  message = null
}: AuditInput) {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (
      id, user_id, action, target_type, target_id, status, message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    randomUUID(),
    userId,
    action,
    targetType,
    targetId,
    status,
    message,
    new Date().toISOString()
  );
}

export function touchLastLogin(userId: string) {
  const db = getDb();
  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    userId
  );
}
