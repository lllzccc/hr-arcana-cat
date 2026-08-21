import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const db = getDb();
    const run =
      user.role === "admin"
        ? (db
            .prepare(
              `SELECT
                id,
                workflow_id as workflowId,
                question,
                file_id as fileId,
                status,
                result_json as resultJson,
                created_at as createdAt
               FROM workflow_runs
               WHERE id = ?`
            )
            .get(id) as { resultJson?: string } | undefined)
        : (db
            .prepare(
              `SELECT
                id,
                workflow_id as workflowId,
                question,
                file_id as fileId,
                status,
                result_json as resultJson,
                created_at as createdAt
               FROM workflow_runs
               WHERE id = ? AND (user_id = ? OR user_id IS NULL)`
            )
            .get(id, user.id) as { resultJson?: string } | undefined);

    if (!run) {
      return NextResponse.json(
        { ok: false, message: "未找到该工作流运行记录。" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      run: {
        ...run,
        result: run.resultJson ? JSON.parse(run.resultJson) : null,
        resultJson: undefined
      }
    });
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
