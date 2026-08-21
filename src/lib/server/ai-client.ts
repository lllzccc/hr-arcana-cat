import {
  AiConnectionError,
  readAiRuntimeConfig,
  type AiRuntimeConfig
} from "./ai-config";
import type { AiMessage } from "./prompt-builder";

const CHAT_COMPLETIONS_PATH = "/chat/completions";
const AI_CALL_TIMEOUT_MS = 120_000;

export type AiCallResult = {
  content: string;
  model: string;
};

export type CallAiOptions = {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  runtime?: AiRuntimeConfig;
  timeoutMs?: number;
};

function mapStatus(status: number) {
  if (status === 401 || status === 403) return "API Key 无效或无权限，请检查密钥后重试。";
  if (status === 404) return "Base URL 或模型接口不存在，请检查配置后重试。";
  if (status === 429) return "服务请求过于频繁，请稍后重试。";
  return `模型服务返回错误状态码 ${status}，请检查配置后重试。`;
}

function normalizeContent(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text?: unknown }).text ?? "");
        }
        return "";
      })
      .join("")
      .trim();
  }
  return "";
}

/**
 * Calls an OpenAI-compatible `/chat/completions` endpoint. Never includes
 * API keys or Authorization headers in thrown errors.
 */
export async function callAi(
  messages: AiMessage[],
  options: CallAiOptions = {}
): Promise<AiCallResult> {
  const runtime = options.runtime ?? readAiRuntimeConfig();
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? AI_CALL_TIMEOUT_MS;

  if (!runtime.apiKey) {
    throw new AiConnectionError("尚未配置 API Key，请先在设置页保存配置。", 400);
  }
  if (!runtime.baseUrl) {
    throw new AiConnectionError("尚未配置 Base URL，请先在设置页保存配置。", 400);
  }
  if (!messages.length) {
    throw new AiConnectionError("模型请求消息不能为空。", 400);
  }

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(`${runtime.baseUrl}${CHAT_COMPLETIONS_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${runtime.apiKey}`
      },
      body: JSON.stringify({
        model: runtime.model,
        temperature: 0.2,
        messages
      }),
      signal: controller.signal
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiConnectionError("模型调用超时，请稍后重试或检查网络与 Base URL。", 504);
    }
    throw new AiConnectionError("无法连接模型服务，请检查网络或 Base URL 后重试。", 502);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }

  if (!response.ok) {
    throw new AiConnectionError(mapStatus(response.status), response.status);
  }

  const payload = (await response.json().catch(() => null)) as {
    model?: string;
    choices?: Array<{ message?: { content?: unknown } }>;
  } | null;

  const content = normalizeContent(payload?.choices?.[0]?.message?.content);
  if (!content) {
    throw new AiConnectionError("模型返回内容为空，请重试本回合。", 502);
  }

  return {
    content,
    model: payload?.model ?? runtime.model
  };
}
