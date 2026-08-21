import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import { AiConfigValidationError, parseAiConfigInput, readAiPublicConfig, saveAiRuntimeConfig } from "@/lib/server/ai-config";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";

export const runtime = "nodejs";

export async function GET() {
  try {
    requireLocalGameAdmin();
    return NextResponse.json({ config: readAiPublicConfig() });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const user = requireLocalGameAdmin();

    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      return NextResponse.json({ message: "请求体不是合法的 JSON。" }, { status: 400 });
    }

    const input = parseAiConfigInput(raw);
    const config = saveAiRuntimeConfig(input);

    writeAuditLog({
      userId: user.id,
      action: "game.ai_config.save",
      targetType: "ai_config",
      targetId: "default",
      message: `保存 AI 配置：${config.provider} / ${config.model}`
    });

    return NextResponse.json({ config });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof AiConfigValidationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
