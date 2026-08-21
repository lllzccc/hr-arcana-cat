import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetDbForTests } from "@/lib/server/db";
import { ensureGameSkillSeeds, listGameSkills } from "@/lib/server/game-skills";
import { setTestDbPath } from "@/lib/server/paths";
import { POST } from "./route";

describe("POST /api/game/skills/[id]/import", () => {
  let tmpDir: string;
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-card-import-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
    ensureGameSkillSeeds();
  });
  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("overwrites an existing card with the first SKILL.md", async () => {
    const before = listGameSkills().find((card) => card.id === "identify");
    expect(before).toBeTruthy();

    const zip = new JSZip();
    zip.file(
      "pack/SKILL.md",
      "---\nname: 自定义识别\ndescription: 覆盖识别卡\noutput-format: html\n---\n# 流程\n只做证据核验。"
    );
    const blob = await zip.generateAsync({ type: "arraybuffer" });
    const form = new FormData();
    form.append("file", new File([blob], "identify.zip", { type: "application/zip" }));

    const response = await POST(
      new Request("http://localhost/api/game/skills/identify/import", {
        method: "POST",
        body: form
      }),
      { params: Promise.resolve({ id: "identify" }) }
    );
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.skill.id).toBe("identify");
    expect(payload.skill.name).toBe("自定义识别");
    expect(payload.skill.skill.defaultOutputFormat).toBe("html");
    expect(payload.skill.skill.prompt).toContain("只做证据核验");
    expect(payload.skill.skill.importedFrom.fileName).toBe("identify.zip");
  });
});
