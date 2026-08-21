import { NextResponse } from "next/server";
import { AuthError, requireUser, writeAuditLog } from "@/lib/server/auth";
import { updateCapability } from "@/lib/server/capabilities";
import type { Capability, CapabilityConfig, CapabilityStatus } from "@/lib/capability-types";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string; domain?: string; description?: string;
      status?: CapabilityStatus; config?: CapabilityConfig;
    };
    if (!body.name || !body.config) return NextResponse.json({ message: "能力配置不完整。" }, { status: 400 });
    const updated = updateCapability(id, {
      name: body.name,
      domain: body.domain || "其他能力",
      description: body.description || body.config.purpose,
      status: body.status || "draft",
      config: body.config
    } as Pick<Capability, "name" | "domain" | "description" | "status" | "config">);
    if (!updated) return NextResponse.json({ message: "未找到该能力。" }, { status: 404 });
    writeAuditLog({ userId: user.id, action: "capability.update", targetType: "capability", targetId: id, message: `更新能力：${body.name}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ message: error.message }, { status: error.status });
    throw error;
  }
}
