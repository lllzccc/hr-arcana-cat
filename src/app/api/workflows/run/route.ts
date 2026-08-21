import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AuthError, requireUser, writeAuditLog } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { defaultEvidence, demoRows, workflows, type WorkflowId } from "@/lib/mock/hr-data";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await requireUser().catch((error) => {
    if (error instanceof AuthError) {
      return error;
    }
    throw error;
  });

  if (user instanceof AuthError) {
    return NextResponse.json(
      { ok: false, message: user.message },
      { status: user.status }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    workflowId?: WorkflowId;
    question?: string;
    fileId?: string | null;
  };

  const workflowId = body.workflowId || "candidate-match";
  const workflow = workflows.find((item) => item.id === workflowId);
  const question = body.question || "Analyze the uploaded HR data.";
  const db = getDb();

  if (body.fileId && user.role !== "admin") {
    const ownedFile = db
      .prepare("SELECT id FROM files WHERE id = ? AND (user_id = ? OR user_id IS NULL)")
      .get(body.fileId, user.id);

    if (!ownedFile) {
      writeAuditLog({
        userId: user.id,
        action: "workflow.run",
        targetType: "workflow",
        targetId: workflowId,
        status: "error",
        message: "运行失败：无法访问所选文件。"
      });
      return NextResponse.json(
        { ok: false, message: "无法访问所选文件，请重新上传后再运行。" },
        { status: 403 }
      );
    }
  }

  const result = {
    summary: `${workflow?.name ?? "HR 分析"}已完成：${question}。当前 Starter 返回的是稳定的演示结果，后续可以把这里替换成真实模型调用。`,
    confidence: "中" as const,
    scores: [
      {
        label: "数据就绪度",
        value: body.fileId ? 82 : 74,
        note: body.fileId ? "本次运行已上传本地文件。" : "当前使用样例数据完成演示流程。"
      },
      {
        label: "证据覆盖度",
        value: 78,
        note: "建议已关联三条可复核证据。"
      },
      {
        label: "复核优先级",
        value: 68,
        note: "涉及人员决策，建议人工复核后再执行。"
      }
    ],
    rows: demoRows.map((row, index) => ({
      name: row.name,
      role: row.role,
      recommendation:
        index === 0
          ? "优先进入下一步"
          : index === 1
            ? "对照岗位标准复核"
            : "建议经理复核",
      risk:
        index === 2
          ? "潜在工作负荷风险"
          : index === 1
            ? "缺少寻访证据"
            : "短期风险较低",
      confidence: row.confidence
    })),
    actions: [
      "应用建议前先复核证据。",
      "导出结果，用于最终演示故事。",
      "比赛命题明确后，把这条 mock route 替换成对应提示词。"
    ]
  };

  const runId = randomUUID();
  db.prepare(
    "INSERT INTO workflow_runs (id, workflow_id, question, file_id, user_id, status, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    runId,
    workflowId,
    question,
    body.fileId ?? null,
    user.id,
    "completed",
    JSON.stringify({ result, evidence: defaultEvidence }),
    new Date().toISOString()
  );

  writeAuditLog({
    userId: user.id,
    action: "workflow.run",
    targetType: "workflow_run",
    targetId: runId,
    message: `运行 ${workflow?.name ?? workflowId}。`
  });

  return NextResponse.json({
    ok: true,
    id: runId,
    result,
    evidence: defaultEvidence
  });
}
