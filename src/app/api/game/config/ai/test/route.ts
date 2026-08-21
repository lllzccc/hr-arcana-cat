import { NextResponse } from "next/server";
import {
  AiConfigValidationError,
  AiConnectionError,
  assertEmptyAiConnectionTestBody,
  readAiRuntimeConfig,
  testAiRuntimeConnection
} from "@/lib/server/ai-config";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    requireLocalGameAdmin();

    const text = await request.text();
    let raw: unknown = null;
    if (text.trim()) {
      try {
        raw = JSON.parse(text);
      } catch {
        return NextResponse.json({ ok: false, message: "请求体不是合法的 JSON。" }, { status: 400 });
      }
    }
    assertEmptyAiConnectionTestBody(raw);

    const config = readAiRuntimeConfig();
    const result = await testAiRuntimeConnection(config);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    if (error instanceof AiConfigValidationError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    if (error instanceof AiConnectionError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }
    throw error;
  }
}
