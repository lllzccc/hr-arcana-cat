import { NextResponse } from "next/server";
import { AuthError, requireUser, writeAuditLog } from "@/lib/server/auth";
import { createCapability, listCapabilities } from "@/lib/server/capabilities";
import type { CapabilityConfig } from "@/lib/capability-types";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ capabilities: listCapabilities() });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ message: error.message }, { status: error.status });
    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json()) as {
      name?: string;
      domain?: string;
      description?: string;
      config?: CapabilityConfig;
    };
    if (!body.name?.trim() || !body.config) {
      return NextResponse.json({ message: "请先生成或填写完整的能力配置。" }, { status: 400 });
    }
    const id = createCapability({
      name: body.name.trim(),
      domain: body.domain?.trim() || "其他能力",
      description: body.description?.trim() || body.config.purpose,
      config: body.config
    }, user.id);
    writeAuditLog({ userId: user.id, action: "capability.create", targetType: "capability", targetId: id, message: `创建能力：${body.name}` });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ message: error.message }, { status: error.status });
    throw error;
  }
}
