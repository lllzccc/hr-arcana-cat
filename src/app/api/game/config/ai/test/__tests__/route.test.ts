import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestConfigDir, setTestDbPath } from "@/lib/server/paths";
import { saveAiRuntimeConfig } from "@/lib/server/ai-config";
import { LOCAL_GAME_USER_ID } from "@/lib/server/local-user";
import { POST } from "@/app/api/game/config/ai/test/route";

const SENTINEL_KEY = "sk-connection-test-sentinel-xyz789";

function testRequest(body?: unknown) {
  return POST(
    new Request("http://localhost/api/game/config/ai/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
    })
  );
}

describe("/api/game/config/ai/test", () => {
  let tmpDir: string;
  let fetchStub: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "game-ai-test-route-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    setTestConfigDir(path.join(tmpDir, "config"));
    resetDbForTests();
    saveAiRuntimeConfig({
      provider: "openai-compatible",
      model: "test-model",
      baseUrl: "https://example.test/v1",
      apiKey: SENTINEL_KEY
    });
    fetchStub = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ model: "stub-model" })
    });
    vi.stubGlobal("fetch", fetchStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetDbForTests();
    setTestDbPath(null);
    setTestConfigDir(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("succeeds with no request body and never echoes the saved key", async () => {
    const response = await testRequest();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true, model: "stub-model", message: "连接成功。" });
    expect(JSON.stringify(body)).not.toContain(SENTINEL_KEY);
  });

  it("never echoes the saved key in an error response", async () => {
    fetchStub.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });

    const response = await testRequest();
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(JSON.stringify(body)).not.toContain(SENTINEL_KEY);
    expect(body.message).toContain("API Key 无效或无权限");
  });

  it("rejects a request body carrying any field with 400 and does not call fetch", async () => {
    const response = await testRequest({ apiKey: "sk-attempt-override" });
    expect(response.status).toBe(400);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON with 400, not 500", async () => {
    const response = await testRequest("{not-json");
    expect(response.status).toBe(400);
  });

  it("returns 403 when the local demo-admin account is not an admin", async () => {
    getDb().prepare("UPDATE users SET role = 'user' WHERE id = ?").run(LOCAL_GAME_USER_ID);

    const response = await testRequest();
    expect(response.status).toBe(403);
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
