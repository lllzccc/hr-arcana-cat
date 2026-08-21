import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath } from "@/lib/server/paths";
import { ensureGameSkillSeeds } from "@/lib/server/game-skills";
import { PATCH } from "@/app/api/game/skills/[id]/route";

function patchRequest(id: string, body: unknown) {
  return PATCH(
    new Request(`http://localhost/api/game/skills/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }),
    { params: Promise.resolve({ id }) }
  );
}

describe("PATCH /api/game/skills/[id]", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "game-skills-route-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
    ensureGameSkillSeeds();
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("accepts a partial patch containing only name and returns the merged card", async () => {
    const response = await patchRequest("identify", { name: "人才识别（路由测试）" });

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.skill.name).toBe("人才识别（路由测试）");
    expect(body.skill.description).toBe("识别高风险人才及关键群体");
  });

  it("rejects a patch with an unknown field with 400", async () => {
    const response = await patchRequest("identify", { name: "x", extra: "not allowed" });
    expect(response.status).toBe(400);
  });

  it("rejects an empty object with 400", async () => {
    const response = await patchRequest("identify", {});
    expect(response.status).toBe(400);
  });

  it("returns 404 for an unknown id even with a valid partial patch", async () => {
    const response = await patchRequest("does-not-exist", { name: "x" });
    expect(response.status).toBe(404);
  });

  it("writes an audit log entry owned by demo-admin on a successful partial patch", async () => {
    const response = await patchRequest("identify", { name: "人才识别（审计测试）" });
    expect(response.status).toBe(200);

    const row = getDb()
      .prepare(
        `SELECT user_id as userId FROM audit_logs WHERE action = 'game.skill.update' ORDER BY created_at DESC LIMIT 1`
      )
      .get() as { userId: string } | undefined;
    expect(row?.userId).toBe("demo-admin");
  });

  it("rejects an explicit null field with 400 and writes no audit log entry", async () => {
    const response = await patchRequest("identify", { name: null });
    expect(response.status).toBe(400);

    const row = getDb()
      .prepare(`SELECT id FROM audit_logs WHERE action = 'game.skill.update' LIMIT 1`)
      .get();
    expect(row).toBeUndefined();
  });
});
