import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import {
  createGameRun,
  GameRunValidationError
} from "@/lib/server/game-runs";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = requireLocalGameAdmin();

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return NextResponse.json({ message: "请求体不是合法的 JSON。" }, { status: 400 });
    }

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ message: "请求体格式不正确。" }, { status: 400 });
    }

    const body = raw as {
      instruction?: unknown;
      skillIds?: unknown;
      materialIds?: unknown;
    };

    if (typeof body.instruction !== "string") {
      return NextResponse.json({ message: "instruction 必须是字符串。" }, { status: 400 });
    }
    if (!Array.isArray(body.skillIds) || body.skillIds.some((id) => typeof id !== "string")) {
      return NextResponse.json({ message: "skillIds 必须是字符串数组。" }, { status: 400 });
    }
    if (!Array.isArray(body.materialIds) || body.materialIds.some((id) => typeof id !== "string")) {
      return NextResponse.json({ message: "materialIds 必须是字符串数组。" }, { status: 400 });
    }

    const run = createGameRun({
      instruction: body.instruction,
      skillIds: body.skillIds,
      materialIds: body.materialIds
    });

    writeAuditLog({
      userId: user.id,
      action: "game.run.create",
      targetType: "game_run",
      targetId: run.id,
      message: `创建游戏运行：${run.instruction.slice(0, 80)}`
    });

    return NextResponse.json({ run });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof GameRunValidationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
