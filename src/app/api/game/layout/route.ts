import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/server/auth";
import { LocalGameAdminError, requireLocalGameAdmin } from "@/lib/server/local-user";
import { readPersistedWireframeLayout, savePersistedWireframeLayout } from "@/lib/server/wireframe-layout";
import { WireframeLayoutValidationError, parseWireframeLayoutInput } from "@/lib/wireframe-layout";

export const runtime = "nodejs";

export async function GET() {
  try {
    requireLocalGameAdmin();
    const result = readPersistedWireframeLayout();
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof WireframeLayoutValidationError) {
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

    const layout = savePersistedWireframeLayout(parseWireframeLayoutInput(raw));

    writeAuditLog({
      userId: user.id,
      action: "game.layout.save",
      targetType: "wireframe_layout",
      targetId: "default",
      message: "保存线框布局到项目配置文件"
    });

    return NextResponse.json({ layout, persisted: true });
  } catch (error) {
    if (error instanceof LocalGameAdminError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof WireframeLayoutValidationError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
