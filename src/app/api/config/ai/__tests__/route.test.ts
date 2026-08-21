import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestConfigDir, setTestDbPath } from "@/lib/server/paths";

vi.mock("next/headers", () => ({
  cookies: vi.fn()
}));

import { cookies } from "next/headers";
import { SESSION_COOKIE, createSession } from "@/lib/server/auth";
import { GET, POST } from "@/app/api/config/ai/route";

const SENTINEL_KEY = "sk-legacy-route-sentinel-def456";

function mockCookie(token: string | null) {
  (cookies as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    get: (name: string) => (token && name === SESSION_COOKIE ? { value: token } : undefined)
  });
}

function postRequest(body: unknown) {
  return POST(
    new Request("http://localhost/api/config/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body)
    })
  );
}

/**
 * This route stays on the original cookie-session admin check
 * (`requireUser` + `requireRole`), authenticating whichever account is
 * currently logged in. It is intentionally NOT the same boundary as
 * `/api/game/config/ai`, which never inspects a cookie and instead always
 * checks the server-owned `demo-admin` row directly (see
 * `src/app/api/game/config/ai/__tests__/route.test.ts` for that side of the
 * comparison).
 */
describe("/api/config/ai (legacy, cookie-session admin)", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "legacy-ai-config-route-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    setTestConfigDir(path.join(tmpDir, "config"));
    resetDbForTests();
    mockCookie(null);
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    setTestConfigDir(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.clearAllMocks();
  });

  it("GET returns 401 with no session cookie (unlike the game route, which never needs one)", async () => {
    const response = await GET();
    expect(response.status).toBe(401);
  });

  it("POST returns 401 with no session cookie", async () => {
    const response = await postRequest({
      provider: "p",
      model: "m",
      baseUrl: "https://example.test/v1",
      apiKey: ""
    });
    expect(response.status).toBe(401);
  });

  it("returns 403 for a logged-in non-admin session", async () => {
    const session = createSession("demo-user");
    mockCookie(session.token);

    const response = await GET();
    expect(response.status).toBe(403);
  });

  it("succeeds for a logged-in admin session", async () => {
    const session = createSession("demo-admin");
    mockCookie(session.token);

    const response = await GET();
    expect(response.status).toBe(200);
  });

  it("still enforces its own cookie-session admin check even when the local demo-admin row is downgraded (independent from the game route's boundary)", async () => {
    getDb().prepare("UPDATE users SET role = 'user' WHERE id = 'demo-admin'").run();
    const session = createSession("demo-admin");
    mockCookie(session.token);

    const response = await GET();
    // demo-admin's *session* role is now 'user', so the check fails through
    // the same cookie-session mechanism used for any other account — this
    // route never has a separate "local admin" concept.
    expect(response.status).toBe(403);
  });

  describe("POST validation (admin session)", () => {
    beforeEach(() => {
      const session = createSession("demo-admin");
      mockCookie(session.token);
    });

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

    it("saves successfully and never echoes the raw key", async () => {
      const response = await postRequest({
        provider: "openai-compatible",
        model: "test-model",
        baseUrl: "https://example.test/v1",
        apiKey: SENTINEL_KEY
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(JSON.stringify(body)).not.toContain(SENTINEL_KEY);
    });
  });
});
