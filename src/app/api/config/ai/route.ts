import { NextResponse } from "next/server";
import { AuthError, requireRole, requireUser, writeAuditLog } from "@/lib/server/auth";
import { AiConfigValidationError, parseAiConfigInput, readAiPublicConfig, saveAiRuntimeConfig } from "@/lib/server/ai-config";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    requireRole(user, "admin");

    return NextResponse.json({ config: readAiPublicConfig() });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status }
      );
    }

    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    requireRole(user, "admin");

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return NextResponse.json({ ok: false, message: "请求体不是合法的 JSON。" }, { status: 400 });
    }

    const input = parseAiConfigInput(raw);
    const config = saveAiRuntimeConfig(input);

    writeAuditLog({
      userId: user.id,
      action: "ai_config.save",
      targetType: "ai_config",
      targetId: "default",
      message: `保存 AI 配置：${config.provider} / ${config.model}`
    });

    return NextResponse.json({ ok: true, apiKeyMasked: config.apiKeyMasked });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status }
      );
    }
    if (error instanceof AiConfigValidationError) {
      return NextResponse.json({ ok: false, message: error.message }, { status: error.status });
    }

    throw error;
  }
}
