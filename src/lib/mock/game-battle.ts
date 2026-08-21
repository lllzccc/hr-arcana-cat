import type { GameMaterial, GameReport, GameRoundPhase, RoundResult } from "@/lib/game-types";

export type MockRoundInput = {
  phase: GameRoundPhase;
  instruction: string;
  clarification?: string;
  outputs?: string[];
  skillNames: string[];
  materialNames: string[];
};

const reports = new Map<string, GameReport>();

function delay(ms = 720) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

export const SAMPLE_MATERIALS: Array<Pick<GameMaterial, "originalName" | "mimeType" | "size">> = [
  { originalName: "离职名单-2025Q2.csv", mimeType: "text/csv", size: 18432 },
  { originalName: "人才盘点结果.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: 42100 },
  { originalName: "核心岗位说明书.md", mimeType: "text/markdown", size: 6120 }
];

export function createMockMaterial(
  file: Pick<GameMaterial, "originalName" | "mimeType" | "size">
): GameMaterial {
  return {
    id: uid("mat"),
    originalName: file.originalName,
    mimeType: file.mimeType,
    size: file.size,
    status: "ready",
    error: null,
    createdAt: nowIso()
  };
}

export async function mockUploadMaterials(files: File[]): Promise<GameMaterial[]> {
  await delay(360);
  return files.map((file) =>
    createMockMaterial({
      originalName: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size
    })
  );
}

export function mockSampleMaterials(): GameMaterial[] {
  return SAMPLE_MATERIALS.map(createMockMaterial);
}

export async function mockCreateRun(): Promise<{ id: string }> {
  await delay(180);
  return { id: uid("run") };
}

export function getMockReport(id: string): GameReport | null {
  return reports.get(id) ?? null;
}

function buildMockReport(input: MockRoundInput): GameReport {
  const skills = input.skillNames.length ? input.skillNames.join("、") : "未选卡牌";
  const materials = input.materialNames.length ? input.materialNames.join("、") : "示例材料";
  const focus = input.clarification?.trim() || "核心岗位与高潜人才";
  const outputs = input.outputs?.length ? input.outputs.join("、") : "Markdown 报告";
  const id = uid("rpt");
  const report: GameReport = {
    id,
    runId: uid("run"),
    title: "关键人才流失分析（Mock）",
    createdAt: nowIso(),
    markdown: `# 关键人才流失分析

> 测试版 mock 报告，未调用真实模型。

## 结论

结合「${input.instruction || "识别高风险人才并分析流失原因"}」，本轮将分析范围收束到 **${focus}**。已调用卡牌：${skills}。

当前判断：研发与核心业务岗出现成批流失信号，主要驱动是发展路径不清、薪酬带宽落后，以及管理者反馈密度不足。

## 依据

- 材料：${materials}
- 高风险人群集中在司龄 2-4 年的核心贡献者
- 近两季主动离职中，约六成提到晋升不透明或岗位天花板
- 关键管理者的一对一记录明显少于团队均值

## 置信度

中。样本覆盖了盘点与离职名单，但缺少面谈原文和薪酬带宽对照，不能把原因强度当成最终事实。

## 下一步

1. 先复核 8-12 名高潜/核心岗名单，避免误伤
2. 补齐管理者面谈与薪酬带宽材料后再复盘
3. 产出物按你确认的格式生成：${outputs}
`
  };
  reports.set(id, report);
  return report;
}

export async function mockExecuteRound(input: MockRoundInput): Promise<RoundResult> {
  await delay(860);

  if (input.phase === "strategy") {
    const skills = input.skillNames.join("、") || "默认分析卡";
    return {
      phase: "strategy",
      attempt: 1,
      summary: `已根据「${input.instruction.slice(0, 36) || "本轮策略"}」调用 ${skills}。初步圈出研发与核心业务岗的高风险人群，需要先确认分析范围。`,
      clarificationQuestion: "本轮应聚焦哪一类人群？",
      confidence: "中",
      reportId: null
    };
  }

  if (input.phase === "clarify") {
    const focus = input.clarification?.trim() || "核心岗位与高潜人才";
    return {
      phase: "clarify",
      attempt: 1,
      summary: `范围已收束到「${focus}」。流失信号主要来自发展路径、薪酬带宽和管理者反馈密度，可进入产出确认。`,
      clarificationQuestion: null,
      confidence: "中",
      reportId: null
    };
  }

  const report = buildMockReport(input);
  return {
    phase: "output",
    attempt: 1,
    summary: `已按 ${input.outputs?.join("、") || "分析报告"} 生成 mock 报告。结论可复核，证据与下一步已写入报告。`,
    clarificationQuestion: null,
    confidence: "中",
    reportId: report.id
  };
}
