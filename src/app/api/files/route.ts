import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const files =
      user.role === "admin"
        ? db
            .prepare(
              `SELECT
                files.id,
                files.original_name as originalName,
                files.stored_path as storedPath,
                files.mime_type as mimeType,
                files.size,
                files.created_at as createdAt,
                users.email as ownerEmail
               FROM files
               LEFT JOIN users ON users.id = files.user_id
               ORDER BY files.created_at DESC`
            )
            .all()
        : db
            .prepare(
              `SELECT
                id,
                original_name as originalName,
                stored_path as storedPath,
                mime_type as mimeType,
                size,
                created_at as createdAt
               FROM files
               WHERE user_id = ? OR user_id IS NULL
               ORDER BY created_at DESC`
            )
            .all(user.id);

    return NextResponse.json({ files });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status }
      );
    }

    throw error;
  }
}
