import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser, writeAuditLog } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { hrUploadsDir } from "@/lib/server/paths";

export const runtime = "nodejs";

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function POST(request: Request) {
  const user = await requireUser().catch((error) => {
    if (error instanceof AuthError) {
      return error;
    }
    throw error;
  });

  if (user instanceof AuthError) {
    return NextResponse.json(
      { ok: false, message: user.message },
      { status: user.status }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    writeAuditLog({
      userId: user.id,
      action: "file.upload",
      targetType: "file",
      status: "error",
      message: "上传失败：没有选择文件。"
    });
    return NextResponse.json(
      { ok: false, message: "请先上传文件，再运行分析。" },
      { status: 400 }
    );
  }

  if (file.size > 20 * 1024 * 1024) {
    writeAuditLog({
      userId: user.id,
      action: "file.upload",
      targetType: "file",
      status: "error",
      message: `上传失败：${file.name} 超过 20 MB。`
    });
    return NextResponse.json(
      { ok: false, message: "文件超过 20 MB 演示限制。" },
      { status: 413 }
    );
  }

  await fs.mkdir(hrUploadsDir, { recursive: true });
  const id = randomUUID();
  const storedName = `${id}-${safeFileName(file.name)}`;
  const storedPath = path.join(hrUploadsDir, storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(storedPath, buffer);

  const relativePath = path.join("uploads", "hr-files", storedName);
  const db = getDb();
  db.prepare(
    "INSERT INTO files (id, original_name, stored_path, mime_type, size, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    file.name,
    relativePath,
    file.type || "application/octet-stream",
    file.size,
    user.id,
    new Date().toISOString()
  );

  writeAuditLog({
    userId: user.id,
    action: "file.upload",
    targetType: "file",
    targetId: id,
    message: `上传本地文件：${file.name}`
  });

  return NextResponse.json({
    ok: true,
    id,
    originalName: file.name,
    storedPath: relativePath
  });
}
