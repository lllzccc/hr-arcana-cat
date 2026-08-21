import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/game/layout/route";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { LOCAL_GAME_USER_ID } from "@/lib/server/local-user";
import { setTestConfigDir, setTestDbPath } from "@/lib/server/paths";
import { DEFAULT_WIREFRAME_LAYOUT } from "@/lib/wireframe-layout";

function postRequest(body: unknown) {
  return POST(
    new Request("http://localhost/api/game/layout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body)
    })
  );
}

describe("/api/game/layout", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "game-layout-route-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    setTestConfigDir(path.join(tmpDir, "config"));
    resetDbForTests();
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    setTestConfigDir(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("GET returns factory layout when no project file exists", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.persisted).toBe(false);
    expect(body.layout.dock).toEqual(DEFAULT_WIREFRAME_LAYOUT.dock);
  });

  it("POST writes the layout file and GET reads it back", async () => {
    const layout = {
      ...DEFAULT_WIREFRAME_LAYOUT,
      dock: { ...DEFAULT_WIREFRAME_LAYOUT.dock, x: 200, y: 900 }
    };
    const saved = await postRequest({ layout });
    expect(saved.status).toBe(200);
    const savedBody = await saved.json();
    expect(savedBody.persisted).toBe(true);
    expect(savedBody.layout.dock.x).toBe(200);

    const filePath = path.join(tmpDir, "config", "wireframe-layout.json");
    expect(fs.existsSync(filePath)).toBe(true);

    const loaded = await GET();
    const loadedBody = await loaded.json();
    expect(loadedBody.persisted).toBe(true);
    expect(loadedBody.layout.dock).toEqual(layout.dock);

    const audit = getDb()
      .prepare(`SELECT user_id as userId FROM audit_logs WHERE action = 'game.layout.save' LIMIT 1`)
      .get() as { userId: string } | undefined;
    expect(audit?.userId).toBe(LOCAL_GAME_USER_ID);
  });

  it("rejects malformed JSON with 400", async () => {
    const response = await postRequest("{not-json");
    expect(response.status).toBe(400);
  });

  it("rejects an unknown field with 400", async () => {
    const response = await postRequest({ layout: DEFAULT_WIREFRAME_LAYOUT, extra: true });
    expect(response.status).toBe(400);
  });
});
