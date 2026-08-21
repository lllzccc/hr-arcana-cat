import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db";
import { getConfigDir } from "./paths";

const SECRET_FILE_NAME = "local-ai-secrets.json";
const CHAT_COMPLETIONS_PATH = "/chat/completions";
const CONNECTION_TEST_TIMEOUT_MS = 15000;
const DEFAULT_PROVIDER = "openai-compatible";
const DEFAULT_MODEL = "gpt-4.1-mini";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export class AiConfigValidationError extends Error {
  status = 400;

  constructor(message = "AI 配置不完整或格式不正确。") {
    super(message);
    this.name = "AiConfigValidationError";
  }
}

export class AiConnectionError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "AiConnectionError";
    this.status = status;
  }
}

export type AiConfigInput = {
  provider: string;
  model: string;
  baseUrl: string;
  apiKey: string;
};

/** Runtime config used for real AI calls. `apiKey` is never persisted here. */
export type AiRuntimeConfig = {
  provider: string;
  model: string;
  baseUrl: string;
  apiKey: string;
};

/** Safe-to-expose config: the API key is always masked. */
export type AiPublicConfig = {
  provider: string;
  model: string;
  baseUrl: string;
  apiKeyMasked: string;
  updatedAt: string;
};

export type AiConnectionTestResult = {
  ok: true;
  model: string;
  message: string;
};

function getSecretFilePath() {
  return path.join(getConfigDir(), SECRET_FILE_NAME);
}

function readSecretApiKey(): string {
  try {
    const raw = fs.readFileSync(getSecretFilePath(), "utf8");
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === "string" ? parsed.apiKey : "";
  } catch {
    return "";
  }
}

function writeSecretApiKey(apiKey: string) {
  fs.mkdirSync(getConfigDir(), { recursive: true });
  fs.writeFileSync(getSecretFilePath(), JSON.stringify({ apiKey }, null, 2), "utf8");
}

export function maskApiKey(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "********";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function normalizeBaseUrl(value: string): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) throw new AiConfigValidationError("Base URL 不能为空。");

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AiConfigValidationError("Base URL 格式不正确，请提供完整的 http:// 或 https:// 地址。");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AiConfigValidationError("Base URL 必须使用 http:// 或 https:// 协议。");
  }

  return trimmed.replace(/\/+$/, "");
}

const ALLOWED_AI_CONFIG_KEYS = ["provider", "model", "baseUrl", "apiKey"] as const;
type AiConfigKey = (typeof ALLOWED_AI_CONFIG_KEYS)[number];
const REQUIRED_AI_CONFIG_KEYS: AiConfigKey[] = ["provider", "model", "baseUrl"];
const AI_CONFIG_FIELD_LABELS: Record<AiConfigKey, string> = {
  provider: "服务商 (provider)",
  model: "模型 (model)",
  baseUrl: "Base URL (baseUrl)",
  apiKey: "API Key (apiKey)"
};

function isAiConfigKey(key: string): key is AiConfigKey {
  return (ALLOWED_AI_CONFIG_KEYS as readonly string[]).includes(key);
}

/**
 * Strictly parses an AI-config save request body into an `AiConfigInput`.
 * Used by both the legacy `/api/config/ai` route and the new
 * `/api/game/config/ai` route so the two never duplicate (or diverge on)
 * request validation. Rejects:
 * - a non-object body (including `null` and arrays),
 * - any field outside `provider`/`model`/`baseUrl`/`apiKey`,
 * - a missing `provider`, `model`, or `baseUrl` key,
 * - any present field whose value is not a string (a numeric `apiKey`, for
 *   example, is a validation error — never silently treated as empty).
 * `apiKey` is the only optional field: omitting it (or sending `""`) means
 * "keep the previously saved key", handled later by `saveAiRuntimeConfig`.
 */
export function parseAiConfigInput(raw: unknown): AiConfigInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new AiConfigValidationError("请求体格式不正确，需要提供 JSON 对象。");
  }

  const body = raw as Record<string, unknown>;

  const unknownKeys = Object.keys(body).filter((key) => !isAiConfigKey(key));
  if (unknownKeys.length > 0) {
    throw new AiConfigValidationError(`不支持的字段：${unknownKeys.join("、")}`);
  }

  const missingKeys = REQUIRED_AI_CONFIG_KEYS.filter((key) => !(key in body));
  if (missingKeys.length > 0) {
    throw new AiConfigValidationError(
      `缺少必填字段：${missingKeys.map((key) => AI_CONFIG_FIELD_LABELS[key]).join("、")}。`
    );
  }

  function readOptionalString(key: AiConfigKey): string {
    if (!(key in body)) return "";
    const value = body[key];
    if (typeof value !== "string") {
      throw new AiConfigValidationError(`${AI_CONFIG_FIELD_LABELS[key]} 必须是字符串。`);
    }
    return value;
  }

  return {
    provider: readOptionalString("provider"),
    model: readOptionalString("model"),
    baseUrl: readOptionalString("baseUrl"),
    apiKey: readOptionalString("apiKey")
  };
}

/**
 * Validates a connection-test request body. The test always runs against
 * the currently saved runtime config, so no fields are accepted: an absent
 * or empty body is fine, but any JSON object with keys — or a non-object
 * body — is a validation error.
 */
export function assertEmptyAiConnectionTestBody(raw: unknown): void {
  if (raw === null || raw === undefined) return;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new AiConfigValidationError("测试连接请求体格式不正确，请勿携带任何字段。");
  }
  const keys = Object.keys(raw as Record<string, unknown>);
  if (keys.length > 0) {
    throw new AiConfigValidationError(`测试连接请求不支持的字段：${keys.join("、")}`);
  }
}

type PublicConfigRow = {
  provider: string;
  model: string;
  baseUrl: string;
  updatedAt: string;
};

function readPublicConfigRow(): PublicConfigRow | undefined {
  return getDb()
    .prepare(
      `SELECT provider, model, base_url as baseUrl, updated_at as updatedAt
       FROM ai_config WHERE id = ?`
    )
    .get("default") as PublicConfigRow | undefined;
}

/**
 * Resolves the config actually used for AI calls. API key precedence:
 * 1. `AI_API_KEY` environment variable (when non-empty).
 * 2. The private secrets file (`config/local-ai-secrets.json`).
 * 3. Empty string.
 */
export function readAiRuntimeConfig(): AiRuntimeConfig {
  const row = readPublicConfigRow();
  const envKey = process.env.AI_API_KEY;
  const apiKey = envKey && envKey.trim() ? envKey : readSecretApiKey();

  return {
    provider: row?.provider ?? process.env.AI_PROVIDER ?? DEFAULT_PROVIDER,
    model: row?.model ?? process.env.AI_MODEL ?? DEFAULT_MODEL,
    baseUrl: row?.baseUrl ?? process.env.AI_BASE_URL ?? DEFAULT_BASE_URL,
    apiKey
  };
}

/** Same as `readAiRuntimeConfig`, but with the API key masked for display/response use. */
export function readAiPublicConfig(): AiPublicConfig {
  const runtime = readAiRuntimeConfig();
  const row = readPublicConfigRow();

  return {
    provider: runtime.provider,
    model: runtime.model,
    baseUrl: runtime.baseUrl,
    apiKeyMasked: maskApiKey(runtime.apiKey),
    updatedAt: row?.updatedAt ?? new Date(0).toISOString()
  };
}

/**
 * Persists provider/model/baseUrl in SQLite (masked key only, for legacy UI
 * compatibility) and the real API key in the private secrets file. An empty
 * `apiKey` in the input leaves the previously stored key untouched.
 */
export function saveAiRuntimeConfig(input: AiConfigInput): AiPublicConfig {
  const provider = input.provider?.trim() || DEFAULT_PROVIDER;
  const model = input.model?.trim();
  if (!model) throw new AiConfigValidationError("模型名称不能为空。");
  const baseUrl = normalizeBaseUrl(input.baseUrl);

  const trimmedKey = (input.apiKey ?? "").trim();
  if (trimmedKey) {
    writeSecretApiKey(trimmedKey);
  }
  const effectiveKey = trimmedKey || readSecretApiKey();

  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO ai_config (id, provider, model, base_url, api_key_masked, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         provider = excluded.provider,
         model = excluded.model,
         base_url = excluded.base_url,
         api_key_masked = excluded.api_key_masked,
         updated_at = excluded.updated_at`
    )
    .run("default", provider, model, baseUrl, maskApiKey(effectiveKey), now);

  return readAiPublicConfig();
}

function mapConnectionErrorStatus(status: number): string {
  if (status === 401 || status === 403) return "API Key 无效或无权限，请检查密钥后重试。";
  if (status === 404) return "Base URL 或模型接口不存在，请检查配置后重试。";
  if (status === 429) return "服务请求过于频繁，请稍后重试。";
  return `模型服务返回错误状态码 ${status}，请检查配置后重试。`;
}

/**
 * Sends a minimal, bounded probe request to `{baseUrl}/chat/completions`
 * using the caller-supplied `fetchImpl` (defaults to global `fetch`), so
 * unit tests can inject a local stub instead of reaching the network.
 * Never logs or returns the API key.
 */
export async function testAiRuntimeConnection(
  config: AiRuntimeConfig,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = CONNECTION_TEST_TIMEOUT_MS
): Promise<AiConnectionTestResult> {
  if (!config.apiKey) {
    throw new AiConnectionError("尚未配置 API Key，请先保存配置后再测试连接。", 400);
  }
  if (!config.baseUrl) {
    throw new AiConnectionError("尚未配置 Base URL，请先保存配置后再测试连接。", 400);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}${CHAT_COMPLETIONS_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 8,
        messages: [{ role: "user", content: "回复 OK" }]
      }),
      signal: controller.signal
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiConnectionError("模型连接超时，请检查网络或 Base URL 后重试。", 504);
    }
    throw new AiConnectionError("无法连接模型服务，请检查网络或 Base URL 后重试。", 502);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new AiConnectionError(mapConnectionErrorStatus(response.status), response.status);
  }

  const payload = (await response.json().catch(() => null)) as { model?: string } | null;

  return {
    ok: true,
    model: payload?.model ?? config.model,
    message: "连接成功。"
  };
}
