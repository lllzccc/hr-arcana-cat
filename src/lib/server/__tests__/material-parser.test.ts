import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath, setTestUploadsDir } from "@/lib/server/paths";
import { parseMaterial } from "@/lib/server/material-parser";
import { listGameMaterials, saveGameMaterial } from "@/lib/server/game-materials";

const MAX_EXTRACTED_CHARS = 120_000;

let tempRoot: string;
let fixtureDir: string;

async function writeFixture(name: string, content: string | Buffer) {
  const filePath = path.join(fixtureDir, name);
  await fs.promises.writeFile(filePath, content);
  return filePath;
}

/** Minimal PDF-1.1 with a single Helvetica text string. */
function buildTextPdf(text: string): Buffer {
  const stream = `BT /F1 12 Tf 50 70 Td (${text}) Tj ET`;
  const objects = [
    "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
    "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n",
    "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n",
    `4 0 obj<< /Length ${Buffer.byteLength(stream)} >>stream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n"
  ];

  let body = "%PDF-1.1\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body));
    body += object;
  }

  const xrefStart = Buffer.byteLength(body);
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `${xref}trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(body);
}

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "game-materials-"));
  fixtureDir = path.join(tempRoot, "fixtures");
  fs.mkdirSync(fixtureDir, { recursive: true });
  setTestDbPath(path.join(tempRoot, "test.db"));
  setTestUploadsDir(path.join(tempRoot, "uploads"));
  resetDbForTests();
  getDb();
});

afterEach(() => {
  resetDbForTests();
  setTestDbPath(null);
  setTestUploadsDir(null);
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe("parseMaterial", () => {
  it.each([
    ["people.csv", "name,department\n张三,研发", "张三"],
    ["notes.txt", "访谈记录：工作负荷偏高", "工作负荷偏高"],
    ["rules.md", "# 分析规则\n必须引用证据", "必须引用证据"]
  ])("extracts %s", async (name, content, expected) => {
    const file = await writeFixture(name, content);
    const result = await parseMaterial({
      path: file,
      originalName: name,
      mimeType: "text/plain"
    });
    expect(result.text).toContain(expected);
  });

  it("strips a UTF-8 BOM from text files", async () => {
    const file = await writeFixture("bom.txt", `\uFEFF带BOM的内容`);
    const result = await parseMaterial({
      path: file,
      originalName: "bom.txt",
      mimeType: "text/plain"
    });
    expect(result.text.startsWith("\uFEFF")).toBe(false);
    expect(result.text).toContain("带BOM的内容");
  });

  it("extracts non-empty sheets from an xlsx workbook", async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["姓名", "部门"],
      ["李四", "产品"]
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, "人员");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const file = await writeFixture("people.xlsx", buffer);

    const result = await parseMaterial({
      path: file,
      originalName: "people.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });

    expect(result.text).toContain("人员");
    expect(result.text).toContain("李四");
  });

  it("extracts text from a minimal PDF", async () => {
    const file = await writeFixture("brief.pdf", buildTextPdf("RiskSignal"));
    const result = await parseMaterial({
      path: file,
      originalName: "brief.pdf",
      mimeType: "application/pdf"
    });
    expect(result.text).toContain("RiskSignal");
  });

  it("rejects unsupported extensions with an actionable Chinese error", async () => {
    const file = await writeFixture("malware.exe", "MZ");
    await expect(
      parseMaterial({
        path: file,
        originalName: "malware.exe",
        mimeType: "application/octet-stream"
      })
    ).rejects.toThrow(/不支持|\.exe|CSV|XLSX|PDF|TXT|MD/i);
  });

  it("rejects an unreadable PDF with an actionable Chinese error", async () => {
    const file = await writeFixture("broken.pdf", Buffer.from("%PDF-1.4\nnot-a-real-pdf"));
    await expect(
      parseMaterial({
        path: file,
        originalName: "broken.pdf",
        mimeType: "application/pdf"
      })
    ).rejects.toThrow(/无法解析|无法读取|PDF/);
  });

  it("rejects extracted text that exceeds the character budget", async () => {
    const huge = "A".repeat(MAX_EXTRACTED_CHARS + 1);
    const file = await writeFixture("huge.txt", huge);
    await expect(
      parseMaterial({
        path: file,
        originalName: "huge.txt",
        mimeType: "text/plain"
      })
    ).rejects.toThrow(/120,?000|字数|过长|超出/);
  });
});

describe("saveGameMaterial and listGameMaterials", () => {
  it("persists a ready material and writes extracted text under uploads/hr-files/extracted", async () => {
    const file = new File(["name,department\n王五,销售\n"], "people.csv", { type: "text/csv" });
    const material = await saveGameMaterial(file);

    expect(material.status).toBe("ready");
    expect(material.error).toBeNull();
    expect(material.originalName).toBe("people.csv");

    const listed = listGameMaterials([material.id]);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.status).toBe("ready");

    const row = getDb()
      .prepare(
        `SELECT stored_path as storedPath, extracted_path as extractedPath,
                parse_status as parseStatus, extracted_chars as extractedChars
         FROM files WHERE id = ?`
      )
      .get(material.id) as {
      storedPath: string;
      extractedPath: string;
      parseStatus: string;
      extractedChars: number;
    };

    expect(row.parseStatus).toBe("ready");
    expect(row.extractedChars).toBeGreaterThan(0);
    expect(row.storedPath.replace(/\\/g, "/")).toMatch(/^uploads\/hr-files\//);
    expect(row.extractedPath.replace(/\\/g, "/")).toBe(
      `uploads/hr-files/extracted/${material.id}.txt`
    );

    const extractedAbsolute = path.join(
      tempRoot,
      "uploads",
      "hr-files",
      "extracted",
      `${material.id}.txt`
    );
    expect(fs.existsSync(extractedAbsolute)).toBe(true);
    expect(fs.readFileSync(extractedAbsolute, "utf8")).toContain("王五");
  });

  it("persists a failed parse as error without marking the material ready", async () => {
    const file = new File(["MZ"], "tool.exe", { type: "application/octet-stream" });
    const material = await saveGameMaterial(file);

    expect(material.status).toBe("error");
    expect(material.error).toMatch(/不支持|\.exe/i);

    const row = getDb()
      .prepare("SELECT parse_status as parseStatus, parse_error as parseError FROM files WHERE id = ?")
      .get(material.id) as { parseStatus: string; parseError: string };

    expect(row.parseStatus).toBe("error");
    expect(row.parseError).toBeTruthy();
  });

  it("rejects uploads larger than 20 MB before writing content", async () => {
    const oversized = new File([new Uint8Array(20 * 1024 * 1024 + 1)], "big.txt", {
      type: "text/plain"
    });
    await expect(saveGameMaterial(oversized)).rejects.toThrow(/20\s*MB/);
  });
});
