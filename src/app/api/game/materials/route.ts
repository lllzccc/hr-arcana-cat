import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import {
  GameMaterialValidationError,
  MAX_MATERIALS_PER_REQUEST,
  saveGameMaterial
} from "@/lib/server/game-materials";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = requireLocalGameAdmin();
    const formData = await request.formData();
    const files = formData
      .getAll("file")
      .filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { message: "请至少上传一个材料文件（表单字段名为 file）。" },
        { status: 400 }
      );
    }

    if (files.length > MAX_MATERIALS_PER_REQUEST) {
      return NextResponse.json(
        { message: `单次最多上传 ${MAX_MATERIALS_PER_REQUEST} 个文件。请分批上传。` },
        { status: 400 }
      );
    }

    const materials = [];
    for (const file of files) {
      try {
        const material = await saveGameMaterial(file);
        materials.push(material);
        writeAuditLog({
          userId: user.id,
          action: "game.material.upload",
          targetType: "file",
          targetId: material.id,
          status: material.status === "error" ? "error" : "success",
          message:
            material.status === "error"
              ? `材料解析失败：${file.name}（${material.error ?? "未知错误"}）`
              : `上传并解析材料：${file.name}`
        });
      } catch (error) {
        if (error instanceof GameMaterialValidationError) {
          writeAuditLog({
            userId: user.id,
            action: "game.material.upload",
            targetType: "file",
            status: "error",
            message: `材料上传被拒绝：${file.name}（${error.message}）`
          });
          return NextResponse.json({ message: error.message }, { status: error.status });
        }
        throw error;
      }
    }

    return NextResponse.json({ materials });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
