import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath, setTestUploadsDir } from "@/lib/server/paths";
import { ensureGameSkillSeeds, updateGameSkill } from "@/lib/server/game-skills";
import { saveGameMaterial } from "@/lib/server/game-materials";
import type { CreateGameRunInput, SkillCard } from "@/lib/game-types";

vi.mock("@/lib/server/ai-client", () => ({
  callAi: vi.fn()
}));

import { callAi } from "@/lib/server/ai-client";
import {
  createGameRun,
  executeGameRound,
  getGameReport,
  getGameRun
} from "@/lib/server/game-runs";

const mockedCallAi = vi.mocked(callAi);

let tempRoot: string;
let validRunInput: CreateGameRunInput;
let materialId: string;

beforeEach(async () => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "game-runs-"));
  setTestDbPath(path.join(tempRoot, "test.db"));
  setTestUploadsDir(path.join(tempRoot, "uploads"));
  resetDbForTests();
  getDb();
  ensureGameSkillSeeds();

  const material = await saveGameMaterial(
    new File(["name,department\n张三,研发\n"], "people.csv", { type: "text/csv" })
  );
  materialId = material.id;
  validRunInput = {
    instruction: "请分析研发团队流失风险。",
    skillIds: ["identify", "diagnose"],
    materialIds: [materialId]
  };

  mockedCallAi.mockReset();
  mockedCallAi.mockResolvedValue({
    content:
      "摘要：研发负荷偏高。\n证据缺口：缺少绩效明细。\n澄清问题：是否只看核心岗位？\n置信度：中",
    model: "test-model"
  });
});

afterEach(() => {
  resetDbForTests();
  setTestDbPath(null);
  setTestUploadsDir(null);
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe("game runs state machine", () => {
  it("locks skill snapshots when the run is created", () => {
    const run = createGameRun(validRunInput);
    const before = run.skills.find((card) => card.id === "identify") as SkillCard;
    updateGameSkill("identify", {
      name: before.name,
      description: before.description,
      visual: before.visual,
      skill: { ...before.skill, prompt: "编辑后的新提示词" }
    });
    expect(getGameRun(run.id).skills.find((card) => card.id === "identify")?.version).toBe(
      before.version
    );
    expect(getGameRun(run.id).skills.find((card) => card.id === "identify")?.skill.prompt).toBe(
      before.skill.prompt
    );
  });

  it("does not advance after a failed strategy attempt", async () => {
    const run = createGameRun(validRunInput);
    mockedCallAi.mockRejectedValueOnce(new Error("模型连接超时"));

    await expect(executeGameRound(run.id, { phase: "strategy" })).rejects.toThrow("模型连接超时");
    expect(getGameRun(run.id).phase).toBe("strategy");

    const attempt = getDb()
      .prepare(
        `SELECT status, error_message as errorMessage FROM game_round_attempts
         WHERE run_id = ? AND phase = 'strategy' ORDER BY attempt DESC LIMIT 1`
      )
      .get(run.id) as { status: string; errorMessage: string };
    expect(attempt.status).toBe("error");
    expect(attempt.errorMessage).toContain("模型连接超时");
  });

  it("advances strategy to clarify and output to victory", async () => {
    const run = createGameRun(validRunInput);

    await executeGameRound(run.id, { phase: "strategy" });
    expect(getGameRun(run.id).phase).toBe("clarify");

    mockedCallAi.mockResolvedValueOnce({
      content: "修订后的摘要：聚焦核心岗位。\n证据缺口：无。\n最终报告准备度：可以成稿。\n置信度：高",
      model: "test-model"
    });
    await executeGameRound(run.id, { phase: "clarify", clarification: "核心岗位" });
    expect(getGameRun(run.id).phase).toBe("output");
    expect(getGameRun(run.id).clarification).toBe("核心岗位");

    mockedCallAi.mockResolvedValueOnce({
      content: "```markdown\n# 研发流失风险报告\n\n结论：需关注核心岗位负荷。\n```",
      model: "test-model"
    });
    const result = await executeGameRound(run.id, {
      phase: "output",
      outputs: ["分析报告"]
    });
    expect(result.reportId).toBeTruthy();
    expect(getGameRun(run.id).phase).toBe("victory");
    expect(getGameRun(run.id).status).toBe("completed");

    const report = getGameReport(result.reportId!);
    expect(report.title).toBe("研发流失风险报告");
    expect(report.markdown).toContain("结论：需关注核心岗位负荷");
    expect(report.markdown.startsWith("```")).toBe(false);
  });

  it("rejects a round whose phase does not match the stored phase", async () => {
    const run = createGameRun(validRunInput);
    await expect(executeGameRound(run.id, { phase: "clarify" })).rejects.toThrow(/回合|阶段|strategy/);
  });

  it("requires ready materials and at least one skill", () => {
    expect(() =>
      createGameRun({
        instruction: "分析",
        skillIds: [],
        materialIds: [materialId]
      })
    ).toThrow(/Skill|技能|卡牌/);

    expect(() =>
      createGameRun({
        instruction: "分析",
        skillIds: ["identify"],
        materialIds: ["missing-material"]
      })
    ).toThrow(/材料/);
  });
});
