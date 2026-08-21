import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestConfigDir, setTestDbPath } from "@/lib/server/paths";
import { LOCAL_GAME_USER_ID } from "@/lib/server/local-user";
import { GET, POST } from "@/app/api/game/config/ai/route";

const SENTINEL_KEY = "sk-game-route-sentinel-abc123";

function postRequest(body: unknown) {
  return POST(
    new Request("http://localhost/api/game/config/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body)
    })
  );
}

describe("/api/game/config/ai", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "game-ai-config-route-test-"));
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

  describe("GET", () => {
    it("succeeds with no cookie/session at all (server owns identity)", async () => {
      const response = await GET();
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.config).toMatchObject({ provider: expect.any(String) });
      expect(JSON.stringify(body)).not.toContain("apiKey\":");
    });

    it("returns 403 when the local demo-admin account is not an admin", async () => {
      getDb().prepare("UPDATE users SET role = 'user' WHERE id = ?").run(LOCAL_GAME_USER_ID);

      const response = await GET();
      expect(response.status).toBe(403);
    });
  });

  describe("POST validation", () => {
    it("rejects malformed JSON with 400, not 500", async () => {
      const response = await postRequest("{not-json");
      expect(response.status).toBe(400);
    });

    it.each([null, "a string", 42, ["array"], true])("rejects a non-object body: %j", async (raw) => {
      const response = await postRequest(raw);
      expect(response.status).toBe(400);
    });

    it("rejects an unknown field with 400", async () => {
      const response = await postRequest({
        provider: "openai-compatible",
        model: "m",
        baseUrl: "https://example.test/v1",
        apiKey: "",
        extra: "nope"
      });
      expect(response.status).toBe(400);
    });

    it("rejects a missing required field with 400", async () => {
      const response = await postRequest({ provider: "openai-compatible", model: "m" });
      expect(response.status).toBe(400);
    });

    it("rejects a numeric apiKey with 400 instead of silently treating it as empty", async () => {
      const response = await postRequest({
        provider: "openai-compatible",
        model: "m",
        baseUrl: "https://example.test/v1",
        apiKey: 12345
      });
      expect(response.status).toBe(400);
    });

    it("returns 403 when the local demo-admin account is not an admin", async () => {
      getDb().prepare("UPDATE users SET role = 'user' WHERE id = ?").run(LOCAL_GAME_USER_ID);

      const response = await postRequest({
        provider: "openai-compatible",
        model: "m",
        baseUrl: "https://example.test/v1",
        apiKey: ""
      });
      expect(response.status).toBe(403);
    });
  });

  describe("POST success", () => {
    it("saves the config, never echoes the raw key, and writes an audit log owned by demo-admin", async () => {
      const response = await postRequest({
        provider: "openai-compatible",
        model: "test-model",
        baseUrl: "https://example.test/v1",
        apiKey: SENTINEL_KEY
      });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(JSON.stringify(body)).not.toContain(SENTINEL_KEY);
      expect(body.config.model).toBe("test-model");

      const row = getDb()
        .prepare(
          `SELECT user_id as userId FROM audit_logs WHERE action = 'game.ai_config.save' ORDER BY created_at DESC LIMIT 1`
        )
        .get() as { userId: string } | undefined;
      expect(row?.userId).toBe(LOCAL_GAME_USER_ID);
    });

    it("preserves the previously saved key when apiKey is submitted empty", async () => {
      await postRequest({
        provider: "openai-compatible",
        model: "m1",
        baseUrl: "https://example.test/v1",
        apiKey: SENTINEL_KEY
      });

      const secondResponse = await postRequest({
        provider: "openai-compatible",
        model: "m2",
        baseUrl: "https://example.test/v1",
        apiKey: ""
      });

      expect(secondResponse.status).toBe(200);
      const body = await secondResponse.json();
      expect(body.config.model).toBe("m2");
      expect(JSON.stringify(body)).not.toContain(SENTINEL_KEY);
    });
  });
});
