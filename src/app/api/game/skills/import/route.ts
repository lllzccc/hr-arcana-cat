import { NextResponse } from "next/server";
import { createImportedGameSkills, GameSkillValidationError } from "@/lib/server/game-skills";
import { parseSkillZip } from "@/lib/server/skill-zip";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "请选择包含 SKILL.md 的 ZIP 文件。" }, { status: 400 });
  }

  try {
    const { inputs } = await parseSkillZip(file);
    return NextResponse.json({ skills: createImportedGameSkills(inputs) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Skill ZIP 解析失败。";
    return NextResponse.json(
      { message },
      { status: error instanceof GameSkillValidationError ? 400 : 422 }
    );
  }
}
