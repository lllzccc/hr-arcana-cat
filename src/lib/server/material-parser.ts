import fs from "node:fs/promises";
import path from "node:path";
import * as XLSX from "xlsx";
import { PDFParse } from "pdf-parse";

export const SUPPORTED_EXTENSIONS = new Set([".csv", ".xlsx", ".pdf", ".txt", ".md"]);
export const MAX_EXTRACTED_CHARS = 120_000;

export type ParsedMaterial = {
  text: string;
  charCount: number;
};

export class MaterialParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MaterialParseError";
  }
}

function extensionOf(originalName: string) {
  return path.extname(originalName).toLowerCase();
}

function stripBom(text: string) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function enforceCharBudget(text: string) {
  if (text.length > MAX_EXTRACTED_CHARS) {
    throw new MaterialParseError(
      `提取文本超过 ${MAX_EXTRACTED_CHARS.toLocaleString("zh-CN")} 字上限。请拆分文件或删减无关内容后重新上传。`
    );
  }
  return text;
}

async function readUtf8Text(filePath: string) {
  const raw = await fs.readFile(filePath);
  return stripBom(raw.toString("utf8"));
}

async function parseSpreadsheet(filePath: string) {
  const buffer = await fs.readFile(filePath);
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const chunks: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet).trim();
    if (!csv) continue;
    chunks.push(`## 工作表：${sheetName}\n${csv}`);
  }

  if (chunks.length === 0) {
    throw new MaterialParseError("Excel 文件没有可提取的非空工作表。请确认表格含有数据后重试。");
  }

  return chunks.join("\n\n");
}

async function parsePdf(filePath: string) {
  const data = await fs.readFile(filePath);
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    const text = (result.text ?? "").trim();
    if (!text) {
      throw new MaterialParseError(
        "无法从 PDF 提取可用文本。文件可能是扫描件、加密文件或损坏，请改用可复制文本的 PDF 后重试。"
      );
    }
    return text;
  } catch (error) {
    if (error instanceof MaterialParseError) throw error;
    throw new MaterialParseError(
      "无法解析该 PDF。请确认文件未加密且未损坏，或改存为 TXT/Markdown 后重新上传。"
    );
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

export async function parseMaterial(input: {
  path: string;
  originalName: string;
  mimeType: string;
}): Promise<ParsedMaterial> {
  const extension = extensionOf(input.originalName);
  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    throw new MaterialParseError(
      `不支持的文件类型（${extension || "无扩展名"}）。请上传 CSV、XLSX、PDF、TXT 或 MD 文件。`
    );
  }

  let text: string;
  switch (extension) {
    case ".csv":
    case ".txt":
    case ".md":
      text = await readUtf8Text(input.path);
      break;
    case ".xlsx":
      text = await parseSpreadsheet(input.path);
      break;
    case ".pdf":
      text = await parsePdf(input.path);
      break;
    default:
      throw new MaterialParseError(
        `不支持的文件类型（${extension}）。请上传 CSV、XLSX、PDF、TXT 或 MD 文件。`
      );
  }

  const bounded = enforceCharBudget(text);
  return { text: bounded, charCount: bounded.length };
}
