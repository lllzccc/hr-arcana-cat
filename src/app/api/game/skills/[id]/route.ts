import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import {
  GameSkillNotFoundError,
  GameSkillValidationError,
  updateGameSkill
} from "@/lib/server/game-skills";
import { LOCAL_GAME_USER_ID } from "@/lib/server/local-user";
import type { EditableSkillCard } from "@/lib/game-types";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "请求体不是合法的 JSON。" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "请求体格式不正确。" }, { status: 400 });
  }

  try {
    // `updateGameSkill` owns field-shape validation (only name/description/
    // visual/skill allowed, at least one required) and full-content
    // validation of the merged result, so it is not duplicated here.
    const updated = updateGameSkill(id, body as EditableSkillCard);
    writeAuditLog({
      userId: LOCAL_GAME_USER_ID,
      action: "game.skill.update",
      targetType: "game-skill",
      targetId: id,
      message: `更新技能卡：${updated.name}`
    });
    return NextResponse.json({ skill: updated });
  } catch (error) {
    if (error instanceof GameSkillNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    if (error instanceof GameSkillValidationError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}
