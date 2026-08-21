import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { GameMaterial, GameMaterialStatus } from "@/lib/game-types";
import { getDb } from "./db";
import { LOCAL_GAME_USER_ID } from "./local-user";
import { MaterialParseError, parseMaterial } from "./material-parser";
import {
  getExtractedUploadsDir,
  getHrUploadsDir,
  resolveStoredUploadPath,
  toStoredUploadPath
} from "./paths";

export const MAX_MATERIAL_BYTES = 20 * 1024 * 1024;
export const MAX_MATERIALS_PER_REQUEST = 10;

export class GameMaterialValidationError extends Error {
  status = 400;

  constructor(message: string) {
    super(message);
    this.name = "GameMaterialValidationError";
  }
}

type FileRow = {
  id: string;
  originalName: string;
  mimeType: string | null;
  size: number;
  parseStatus: string;
  parseError: string | null;
  createdAt: string;
};

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._\u4e00-\u9fff-]/g, "_");
}

function toGameMaterial(row: FileRow): GameMaterial {
  const status = (row.parseStatus as GameMaterialStatus) || "ready";
  return {
    id: row.id,
    originalName: row.originalName,
    mimeType: row.mimeType || "application/octet-stream",
    size: row.size,
    status: status === "parsing" || status === "ready" || status === "error" ? status : "error",
    error: row.parseError,
    createdAt: row.createdAt
  };
}

async function ensureUploadFolders() {
  await fs.mkdir(getHrUploadsDir(), { recursive: true });
  await fs.mkdir(getExtractedUploadsDir(), { recursive: true });
}

export function listGameMaterials(ids?: string[]): GameMaterial[] {
  const db = getDb();

  if (!ids) {
    const rows = db
      .prepare(
        `SELECT
          id,
          original_name as originalName,
          mime_type as mimeType,
          size,
          parse_status as parseStatus,
          parse_error as parseError,
          created_at as createdAt
         FROM files
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(LOCAL_GAME_USER_ID) as FileRow[];
    return rows.map(toGameMaterial);
  }

  if (ids.length === 0) return [];

  const placeholders = ids.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT
        id,
        original_name as originalName,
        mime_type as mimeType,
        size,
        parse_status as parseStatus,
        parse_error as parseError,
        created_at as createdAt
       FROM files
       WHERE user_id = ?
         AND id IN (${placeholders})
       ORDER BY created_at DESC`
    )
    .all(LOCAL_GAME_USER_ID, ...ids) as FileRow[];

  const byId = new Map(rows.map((row) => [row.id, toGameMaterial(row)]));
  return ids.map((id) => byId.get(id)).filter((item): item is GameMaterial => Boolean(item));
}

export async function readExtractedMaterialText(id: string): Promise<string | null> {
  const row = getDb()
    .prepare(
      `SELECT extracted_path as extractedPath, parse_status as parseStatus
       FROM files WHERE id = ? AND user_id = ?`
    )
    .get(id, LOCAL_GAME_USER_ID) as
    | { extractedPath: string | null; parseStatus: string }
    | undefined;

  if (!row || row.parseStatus !== "ready" || !row.extractedPath) {
    return null;
  }

  try {
    return await fs.readFile(resolveStoredUploadPath(row.extractedPath), "utf8");
  } catch {
    return null;
  }
}

export async function saveGameMaterial(file: File): Promise<GameMaterial> {
  if (!(file instanceof File)) {
    throw new GameMaterialValidationError("请先选择要上传的材料文件。");
  }

  if (file.size > MAX_MATERIAL_BYTES) {
    throw new GameMaterialValidationError("文件超过 20 MB 演示限制。请压缩或拆分后重新上传。");
  }

  await ensureUploadFolders();

  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const storedName = `${id}-${safeFileName(file.name)}`;
  const storedRelative = toStoredUploadPath("hr-files", storedName);
  const storedAbsolute = path.join(getHrUploadsDir(), storedName);
  const extractedRelative = toStoredUploadPath("hr-files", "extracted", `${id}.txt`);
  const extractedAbsolute = path.join(getExtractedUploadsDir(), `${id}.txt`);
  const mimeType = file.type || "application/octet-stream";

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(storedAbsolute, buffer);

  const db = getDb();
  db.prepare(
    `INSERT INTO files (
      id, original_name, stored_path, mime_type, size, user_id, created_at,
      parse_status, parse_error, extracted_path, extracted_chars
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'parsing', NULL, NULL, 0)`
  ).run(id, file.name, storedRelative, mimeType, file.size, LOCAL_GAME_USER_ID, createdAt);

  try {
    const parsed = await parseMaterial({
      path: storedAbsolute,
      originalName: file.name,
      mimeType
    });
    await fs.writeFile(extractedAbsolute, parsed.text, "utf8");

    db.prepare(
      `UPDATE files
       SET parse_status = 'ready',
           parse_error = NULL,
           extracted_path = ?,
           extracted_chars = ?
       WHERE id = ?`
    ).run(extractedRelative, parsed.charCount, id);
  } catch (error) {
    const message =
      error instanceof MaterialParseError
        ? error.message
        : "材料解析失败。请检查文件内容后重试，或改用 CSV/TXT/MD。";

    db.prepare(
      `UPDATE files
       SET parse_status = 'error',
           parse_error = ?,
           extracted_path = NULL,
           extracted_chars = 0
       WHERE id = ?`
    ).run(message, id);
  }

  const row = db
    .prepare(
      `SELECT
        id,
        original_name as originalName,
        mime_type as mimeType,
        size,
        parse_status as parseStatus,
        parse_error as parseError,
        created_at as createdAt
       FROM files WHERE id = ?`
    )
    .get(id) as FileRow;

  return toGameMaterial(row);
}
