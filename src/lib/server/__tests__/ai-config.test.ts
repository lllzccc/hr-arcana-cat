import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestConfigDir, setTestDbPath } from "@/lib/server/paths";
import {
  AiConfigValidationError,
  AiConnectionError,
  assertEmptyAiConnectionTestBody,
  maskApiKey,
  parseAiConfigInput,
  readAiPublicConfig,
  readAiRuntimeConfig,
  saveAiRuntimeConfig,
  testAiRuntimeConnection
} from "@/lib/server/ai-config";

const SECRET_FILE_NAME = "local-ai-secrets.json";

function baseInput(overrides: Partial<Parameters<typeof saveAiRuntimeConfig>[0]> = {}) {
  return {
    provider: "openai-compatible",
    model: "test-model",
    baseUrl: "https://example.test/v1",
    apiKey: "sk-super-secret",
    ...overrides
  };
}

describe("ai-config", () => {
  let tmpDir: string;
  let configDir: string;
  let secretPath: string;
  const originalEnvKey = process.env.AI_API_KEY;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-config-test-"));
    configDir = path.join(tmpDir, "config");
    secretPath = path.join(configDir, SECRET_FILE_NAME);
    setTestDbPath(path.join(tmpDir, "test.db"));
    setTestConfigDir(configDir);
    resetDbForTests();
    delete process.env.AI_API_KEY;
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    setTestConfigDir(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (originalEnvKey === undefined) {
      delete process.env.AI_API_KEY;
    } else {
      process.env.AI_API_KEY = originalEnvKey;
    }
  });

  describe("secret storage", () => {
    it("stores the key only in the private secrets file", () => {
      saveAiRuntimeConfig(baseInput());

      expect(fs.readFileSync(secretPath, "utf8")).toContain("sk-super-secret");
      expect(JSON.stringify(readAiPublicConfig())).not.toContain("sk-super-secret");

      const dbRow = getDb()
        .prepare("SELECT api_key_masked as apiKeyMasked FROM ai_config WHERE id = 'default'")
        .get() as { apiKeyMasked: string | null };
      expect(dbRow.apiKeyMasked).not.toContain("sk-super-secret");
    });

    it("preserves the existing key when an empty key is saved", () => {
      saveAiRuntimeConfig(baseInput({ model: "m1", apiKey: "sk-first" }));
      saveAiRuntimeConfig(baseInput({ model: "m2", apiKey: "" }));

      expect(readAiRuntimeConfig().apiKey).toBe("sk-first");
      expect(readAiRuntimeConfig().model).toBe("m2");
    });

    it("prefers the AI_API_KEY environment variable over the secrets file", () => {
      saveAiRuntimeConfig(baseInput({ apiKey: "sk-from-file" }));
      process.env.AI_API_KEY = "sk-from-env";

      expect(readAiRuntimeConfig().apiKey).toBe("sk-from-env");
    });

    it("normalizes the base URL by stripping a trailing slash", () => {
      saveAiRuntimeConfig(baseInput({ baseUrl: "https://example.test/v1/" }));

      expect(readAiRuntimeConfig().baseUrl).toBe("https://example.test/v1");
    });

    it("rejects a base URL without an http or https protocol", () => {
      expect(() => saveAiRuntimeConfig(baseInput({ baseUrl: "ftp://example.test/v1" }))).toThrow(
        AiConfigValidationError
      );
    });

    it("rejects a blank model name", () => {
      expect(() => saveAiRuntimeConfig(baseInput({ model: "  " }))).toThrow(AiConfigValidationError);
    });
  });

  describe("maskApiKey", () => {
    it("masks a long key to its first and last four characters", () => {
      expect(maskApiKey("sk-1234567890abcdef")).toBe("sk-1...cdef");
    });

    it("fully masks a short key", () => {
      expect(maskApiKey("sk-123")).toBe("********");
    });

    it("returns an empty string for an empty key", () => {
      expect(maskApiKey("")).toBe("");
    });
  });

  describe("testAiRuntimeConnection", () => {
    function stubFetch(response: Partial<Response> & { json?: () => Promise<unknown> }) {
      return vi.fn().mockResolvedValue({
        ok: response.ok ?? true,
        status: response.status ?? 200,
        json: response.json ?? (async () => ({ model: "stub-model" }))
      } as Response);
    }

    it("calls the chat completions endpoint with a bounded probe request and returns success", async () => {
      const fetchStub = stubFetch({ ok: true, status: 200, json: async () => ({ model: "stub-model" }) });

      const result = await testAiRuntimeConnection(
        { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret" },
        fetchStub as unknown as typeof fetch
      );

      expect(result).toEqual({ ok: true, model: "stub-model", message: "连接成功。" });
      expect(fetchStub).toHaveBeenCalledTimes(1);
      const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
      expect(url).toBe("https://example.test/v1/chat/completions");
      expect(init.headers).toMatchObject({ Authorization: "Bearer sk-secret" });
      const body = JSON.parse(init.body as string);
      expect(body.max_tokens).toBe(8);
      expect(body.messages).toEqual([{ role: "user", content: "回复 OK" }]);
    });

    it("never includes the API key in the returned success payload", async () => {
      const fetchStub = stubFetch({ ok: true, status: 200 });

      const result = await testAiRuntimeConnection(
        { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-should-not-leak" },
        fetchStub as unknown as typeof fetch
      );

      expect(JSON.stringify(result)).not.toContain("sk-should-not-leak");
    });

    it("maps a 401 response to an actionable Chinese message without leaking the key", async () => {
      const fetchStub = stubFetch({ ok: false, status: 401 });

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret-401" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toMatchObject({ message: expect.stringContaining("API Key 无效或无权限") });

      try {
        await testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret-401" },
          fetchStub as unknown as typeof fetch
        );
      } catch (error) {
        expect((error as Error).message).not.toContain("sk-secret-401");
      }
    });

    it("maps a 403 response to the same API-key error message", async () => {
      const fetchStub = stubFetch({ ok: false, status: 403 });

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toMatchObject({ message: expect.stringContaining("API Key 无效或无权限") });
    });

    it("maps a 404 response to a base-url/model-not-found message", async () => {
      const fetchStub = stubFetch({ ok: false, status: 404 });

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toMatchObject({ message: expect.stringContaining("Base URL 或模型接口不存在") });
    });

    it("maps a 429 response to a rate-limit message", async () => {
      const fetchStub = stubFetch({ ok: false, status: 429 });

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toMatchObject({ message: expect.stringContaining("服务请求过于频繁") });
    });

    it("maps an aborted/timed-out request to a timeout message", async () => {
      const abortError = new DOMException("The operation was aborted.", "AbortError");
      const fetchStub = vi.fn().mockRejectedValue(abortError);

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "sk-secret" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toMatchObject({ message: expect.stringContaining("模型连接超时") });
    });

    it("rejects without calling fetch when no API key is configured", async () => {
      const fetchStub = vi.fn();

      await expect(
        testAiRuntimeConnection(
          { provider: "openai-compatible", model: "test-model", baseUrl: "https://example.test/v1", apiKey: "" },
          fetchStub as unknown as typeof fetch
        )
      ).rejects.toThrow(AiConnectionError);
      expect(fetchStub).not.toHaveBeenCalled();
    });
  });

  describe("parseAiConfigInput", () => {
    function validBody(overrides: Record<string, unknown> = {}) {
      return {
        provider: "openai-compatible",
        model: "test-model",
        baseUrl: "https://example.test/v1",
        apiKey: "sk-secret",
        ...overrides
      };
    }

    it("accepts a fully populated, well-typed body", () => {
      expect(parseAiConfigInput(validBody())).toEqual({
        provider: "openai-compatible",
        model: "test-model",
        baseUrl: "https://example.test/v1",
        apiKey: "sk-secret"
      });
    });

    it("treats an omitted apiKey as an empty string (keep existing key)", () => {
      const body = validBody();
      delete (body as Record<string, unknown>).apiKey;
      expect(parseAiConfigInput(body).apiKey).toBe("");
    });

    it.each([null, undefined, "a string", 42, ["array"], true])(
      "rejects a non-object body: %j",
      (raw) => {
        expect(() => parseAiConfigInput(raw)).toThrow(AiConfigValidationError);
      }
    );

    it("rejects an unknown field", () => {
      expect(() => parseAiConfigInput(validBody({ extra: "nope" }))).toThrow(AiConfigValidationError);
    });

    it.each(["provider", "model", "baseUrl"])("rejects a missing required field: %s", (field) => {
      const body = validBody();
      delete (body as Record<string, unknown>)[field];
      expect(() => parseAiConfigInput(body)).toThrow(AiConfigValidationError);
    });

    it("rejects a numeric apiKey instead of silently treating it as empty", () => {
      expect(() => parseAiConfigInput(validBody({ apiKey: 12345 }))).toThrow(AiConfigValidationError);
    });

    it("rejects a numeric model", () => {
      expect(() => parseAiConfigInput(validBody({ model: 123 }))).toThrow(AiConfigValidationError);
    });

    it("rejects a boolean baseUrl", () => {
      expect(() => parseAiConfigInput(validBody({ baseUrl: true }))).toThrow(AiConfigValidationError);
    });
  });

  describe("assertEmptyAiConnectionTestBody", () => {
    it("accepts null and undefined", () => {
      expect(() => assertEmptyAiConnectionTestBody(null)).not.toThrow();
      expect(() => assertEmptyAiConnectionTestBody(undefined)).not.toThrow();
    });

    it("accepts an empty object", () => {
      expect(() => assertEmptyAiConnectionTestBody({})).not.toThrow();
    });

    it("rejects an object carrying any field", () => {
      expect(() => assertEmptyAiConnectionTestBody({ apiKey: "sk-x" })).toThrow(AiConfigValidationError);
    });

    it("rejects a non-object body", () => {
      expect(() => assertEmptyAiConnectionTestBody("not-an-object")).toThrow(AiConfigValidationError);
      expect(() => assertEmptyAiConnectionTestBody(["array"])).toThrow(AiConfigValidationError);
    });
  });
});
