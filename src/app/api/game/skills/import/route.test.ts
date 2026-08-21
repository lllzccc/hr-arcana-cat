import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/lib/server/db";
import { setTestDbPath } from "@/lib/server/paths";
import { POST } from "./route";

describe("POST /api/game/skills/import", () => {
  let tmpDir: string;
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-import-route-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
  });
  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("imports every SKILL.md and preserves its output contract", async () => {
    const zip = new JSZip();
    zip.file("talent/SKILL.md", "---\nname: 人才校准\ndescription: 校准人才结论\noutput-format: pdf\n---\n# 执行流程\n按证据完成校准。");
    zip.file("talent/references/rules.md", "复核规则");
    const blob = await zip.generateAsync({ type: "arraybuffer" });
    const form = new FormData();
    form.append("file", new File([blob], "skills.zip", { type: "application/zip" }));

    const response = await POST(new Request("http://localhost/api/game/skills/import", { method: "POST", body: form }));
    const payload = await response.json();
    expect(response.status).toBe(201);
    expect(payload.skills).toHaveLength(1);
    expect(payload.skills[0].name).toBe("人才校准");
    expect(payload.skills[0].skill.defaultOutputFormat).toBe("pdf");
    expect(payload.skills[0].skill.prompt).toContain("按证据完成校准");
    expect(payload.skills[0].skill.importedFrom.bundledFiles).toContain("talent/references/rules.md");
  });
});
