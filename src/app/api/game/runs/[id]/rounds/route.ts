import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import {
  executeGameRound,
  GameRunNotFoundError,
  GameRunValidationError,
  getGameRun
} from "@/lib/server/game-runs";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";
import type { GameRoundPhase } from "@/lib/game-types";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const PHASES = new Set<GameRoundPhase>(["strategy", "clarify", "output"]);

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = requireLocalGameAdmin();
    const { id } = await context.params;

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
      phase?: unknown;
      clarification?: unknown;
      outputs?: unknown;
    };

    if (typeof body.phase !== "string" || !PHASES.has(body.phase as GameRoundPhase)) {
      return NextResponse.json(
        { message: "phase 必须是 strategy、clarify 或 output。" },
        { status: 400 }
      );
    }

    if (
      body.clarification !== undefined &&
      body.clarification !== null &&
      typeof body.clarification !== "string"
    ) {
      return NextResponse.json({ message: "clarification 必须是字符串。" }, { status: 400 });
    }

    if (
      body.outputs !== undefined &&
      (!Array.isArray(body.outputs) || body.outputs.some((item) => typeof item !== "string"))
    ) {
      return NextResponse.json({ message: "outputs 必须是字符串数组。" }, { status: 400 });
    }

    const result = await executeGameRound(id, {
      phase: body.phase as GameRoundPhase,
      clarification: typeof body.clarification === "string" ? body.clarification : undefined,
      outputs: Array.isArray(body.outputs) ? body.outputs : undefined
    });

    writeAuditLog({
      userId: user.id,
      action: "game.run.round",
      targetType: "game_run",
      targetId: id,
      message: `完成 ${result.phase} 回合（attempt ${result.attempt}）`
    });

    return NextResponse.json({ result, run: getGameRun(id) });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof GameRunNotFoundError || error instanceof GameRunValidationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof Error) {
      return NextResponse.json({ message: error.message }, { status: 502 });
    }
    throw error;
  }
}
