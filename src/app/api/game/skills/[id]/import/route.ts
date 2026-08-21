import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import {
  applyImportedSkillToCard,
  GameSkillNotFoundError,
  GameSkillValidationError
} from "@/lib/server/game-skills";
import { LOCAL_GAME_USER_ID } from "@/lib/server/local-user";
import { parseSkillZip } from "@/lib/server/skill-zip";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "请选择包含 SKILL.md 的 ZIP 文件。" }, { status: 400 });
  }

  try {
    const { inputs, totalSkillFiles } = await parseSkillZip(file, { takeFirstOnly: true });
    const input = inputs[0];
    if (!input) {
      throw new GameSkillValidationError("ZIP 中没有找到 SKILL.md。");
    }
    const skill = applyImportedSkillToCard(id, input);
    writeAuditLog({
      userId: LOCAL_GAME_USER_ID,
      action: "game.skill.import",
      targetType: "game-skill",
      targetId: id,
      message: `为技能卡导入 Skill：${skill.name}`
    });
    return NextResponse.json({
      skill,
      notice:
        totalSkillFiles > 1
          ? `ZIP 含 ${totalSkillFiles} 个 SKILL.md，已使用第一个覆盖本卡：${input.skillPath}。`
          : `已用 ${input.skillPath} 覆盖本卡 Skill。`
    });
  } catch (error) {
    if (error instanceof GameSkillNotFoundError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    if (error instanceof GameSkillValidationError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Skill ZIP 解析失败。";
    return NextResponse.json({ message }, { status: 422 });
  }
}
