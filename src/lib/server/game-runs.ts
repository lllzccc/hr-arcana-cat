import { randomUUID } from "node:crypto";
import type {
  CreateGameRunInput,
  ExecuteRoundInput,
  GameReport,
  GameRoundPhase,
  GameRun,
  GameRunPhase,
  GameRunStatus,
  RoundResult,
  SkillCard
} from "@/lib/game-types";
import { callAi } from "./ai-client";
import { getDb } from "./db";
import { listGameMaterials, readExtractedMaterialText } from "./game-materials";
import { listGameSkills } from "./game-skills";
import { LOCAL_GAME_USER_ID } from "./local-user";
import { buildRoundMessages, type PromptPriorRound } from "./prompt-builder";

export class GameRunValidationError extends Error {
  status = 400;

  constructor(message: string) {
    super(message);
    this.name = "GameRunValidationError";
  }
}

export class GameRunNotFoundError extends Error {
  status = 404;

  constructor(message = "未找到对应的游戏运行记录。") {
    super(message);
    this.name = "GameRunNotFoundError";
  }
}

type RunRow = {
  id: string;
  userId: string;
  instruction: string;
  phase: string;
  status: string;
  skillSnapshotsJson: string;
  materialIdsJson: string;
  clarification: string | null;
  requestedOutputsJson: string;
  reportId: string | null;
  createdAt: string;
  updatedAt: string;
};

type AttemptRow = {
  phase: string;
  attempt: number;
  responseText: string | null;
  status: string;
};

function nowIso() {
  return new Date().toISOString();
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToRun(row: RunRow): GameRun {
  return {
    id: row.id,
    userId: row.userId,
    instruction: row.instruction,
    phase: row.phase as GameRunPhase,
    status: row.status as GameRunStatus,
    skills: parseJson<SkillCard[]>(row.skillSnapshotsJson, []),
    materialIds: parseJson<string[]>(row.materialIdsJson, []),
    clarification: row.clarification,
    requestedOutputs: parseJson<string[]>(row.requestedOutputsJson, []),
    reportId: row.reportId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function getRunRow(runId: string): RunRow {
  const row = getDb()
    .prepare(
      `SELECT
        id,
        user_id as userId,
        instruction,
        phase,
        status,
        skill_snapshots_json as skillSnapshotsJson,
        material_ids_json as materialIdsJson,
        clarification,
        requested_outputs_json as requestedOutputsJson,
        report_id as reportId,
        created_at as createdAt,
        updated_at as updatedAt
       FROM game_runs
       WHERE id = ?`
    )
    .get(runId) as RunRow | undefined;

  if (!row) throw new GameRunNotFoundError();
  return row;
}

export function getGameRun(runId: string): GameRun {
  return rowToRun(getRunRow(runId));
}

export function getGameReport(reportId: string): GameReport {
  const row = getDb()
    .prepare(
      `SELECT id, run_id as runId, title, markdown, created_at as createdAt
       FROM game_reports WHERE id = ?`
    )
    .get(reportId) as GameReport | undefined;

  if (!row) throw new GameRunNotFoundError("未找到对应的分析报告。");
  return row;
}

export function createGameRun(input: CreateGameRunInput): GameRun {
  const instruction = input.instruction?.trim();
  if (!instruction) {
    throw new GameRunValidationError("请先填写分析指令，再开始对局。");
  }

  const skillIds = Array.from(new Set(input.skillIds ?? []));
  if (skillIds.length === 0) {
    throw new GameRunValidationError("请至少选择一张 Skill 卡牌。");
  }

  const materialIds = Array.from(new Set(input.materialIds ?? []));
  if (materialIds.length < 1 || materialIds.length > 10) {
    throw new GameRunValidationError("请选择 1 到 10 份已解析成功的材料。");
  }

  const allSkills = listGameSkills();
  const skills = skillIds.map((id) => {
    const card = allSkills.find((item) => item.id === id);
    if (!card) {
      throw new GameRunValidationError(`未找到 Skill 卡牌：${id}。`);
    }
    return structuredClone(card);
  });

  const materials = listGameMaterials(materialIds);
  if (materials.length !== materialIds.length) {
    throw new GameRunValidationError("存在未知材料，请重新上传后再试。");
  }
  const notReady = materials.filter((item) => item.status !== "ready");
  if (notReady.length > 0) {
    throw new GameRunValidationError(
      `以下材料尚未解析成功，无法开局：${notReady.map((item) => item.originalName).join("、")}。`
    );
  }

  const id = randomUUID();
  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO game_runs (
        id, user_id, instruction, phase, status,
        skill_snapshots_json, material_ids_json, clarification,
        requested_outputs_json, report_id, created_at, updated_at
      ) VALUES (?, ?, ?, 'strategy', 'active', ?, ?, NULL, ?, NULL, ?, ?)`
    )
    .run(
      id,
      LOCAL_GAME_USER_ID,
      instruction,
      JSON.stringify(skills),
      JSON.stringify(materialIds),
      JSON.stringify([]),
      stamp,
      stamp
    );

  return getGameRun(id);
}

function nextPhase(phase: GameRoundPhase): GameRunPhase {
  if (phase === "strategy") return "clarify";
  if (phase === "clarify") return "output";
  return "victory";
}

function stripMarkdownFences(markdown: string) {
  const trimmed = markdown.trim();
  const matched = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  return matched?.[1]?.trim() ?? trimmed;
}

function deriveTitle(markdown: string) {
  const heading = markdown.match(/^#\s+(.+)$/m);
  const title = heading?.[1]?.trim();
  return title || "HR AI 分析报告";
}

function extractField(text: string, labels: string[]) {
  for (const label of labels) {
    const pattern = new RegExp(`${label}[：:]\\s*(.+)$`, "m");
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

function parseRoundResult(
  phase: GameRoundPhase,
  responseText: string,
  reportId: string | null
): RoundResult {
  const confidenceRaw = extractField(responseText, ["置信度"]) ?? "中";
  const confidence =
    confidenceRaw.includes("高") ? "高" : confidenceRaw.includes("低") ? "低" : "中";

  const summary =
    extractField(responseText, ["摘要", "修订后的摘要", "结论"]) ??
    responseText.trim().slice(0, 500);

  const clarificationQuestion =
    phase === "strategy"
      ? extractField(responseText, ["澄清问题"])
      : null;

  return {
    phase,
    attempt: 0,
    summary,
    clarificationQuestion,
    confidence,
    reportId
  };
}

function listSuccessfulPriorRounds(runId: string): PromptPriorRound[] {
  const rows = getDb()
    .prepare(
      `SELECT phase, attempt, response_text as responseText, status
       FROM game_round_attempts
       WHERE run_id = ? AND status = 'success'
       ORDER BY created_at ASC`
    )
    .all(runId) as AttemptRow[];

  return rows.map((row) => {
    const parsed = parseRoundResult(row.phase as GameRoundPhase, row.responseText ?? "", null);
    return {
      phase: row.phase as GameRoundPhase,
      summary: parsed.summary,
      clarificationQuestion: parsed.clarificationQuestion
    };
  });
}

function nextAttemptNumber(runId: string, phase: GameRoundPhase) {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(MAX(attempt), 0) as maxAttempt
       FROM game_round_attempts WHERE run_id = ? AND phase = ?`
    )
    .get(runId, phase) as { maxAttempt: number };
  return row.maxAttempt + 1;
}

export async function executeGameRound(
  runId: string,
  input: ExecuteRoundInput
): Promise<RoundResult> {
  const run = getGameRun(runId);

  if (run.status !== "active") {
    throw new GameRunValidationError("当前对局已结束，无法继续执行回合。");
  }
  if (run.phase === "victory") {
    throw new GameRunValidationError("当前对局已结算，无法继续执行回合。");
  }
  if (input.phase !== run.phase) {
    throw new GameRunValidationError(
      `当前应执行 ${run.phase} 回合，收到的是 ${input.phase}。`
    );
  }

  const clarification =
    input.phase === "clarify"
      ? (input.clarification?.trim() ?? "")
      : run.clarification;
  if (input.phase === "clarify" && !clarification) {
    throw new GameRunValidationError("澄清回合需要填写补充说明。");
  }

  const requestedOutputs =
    input.phase === "output"
      ? (input.outputs ?? []).map((item) => item.trim()).filter(Boolean)
      : run.requestedOutputs;

  const materials = [];
  for (const materialId of run.materialIds) {
    const meta = listGameMaterials([materialId])[0];
    const text = await readExtractedMaterialText(materialId);
    if (!meta || !text) {
      throw new GameRunValidationError("存在无法读取的材料文本，请重新上传后再试。");
    }
    materials.push({ id: materialId, name: meta.originalName, text });
  }

  const messages = buildRoundMessages({
    phase: input.phase,
    instruction: run.instruction,
    clarification: clarification || run.clarification,
    skills: run.skills,
    materials,
    priorRounds: listSuccessfulPriorRounds(runId),
    requestedOutputs
  });

  const attempt = nextAttemptNumber(runId, input.phase);
  const attemptId = randomUUID();
  const started = Date.now();
  const createdAt = nowIso();

  getDb()
    .prepare(
      `INSERT INTO game_round_attempts (
        id, run_id, phase, attempt, request_json, response_text, model,
        status, error_message, duration_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 'running', NULL, NULL, ?)`
    )
    .run(attemptId, runId, input.phase, attempt, JSON.stringify({ messages }), createdAt);

  try {
    const aiResult = await callAi(messages);
    const durationMs = Date.now() - started;
    let reportId: string | null = null;
    let markdownForReport: string | null = null;

    if (input.phase === "output") {
      markdownForReport = stripMarkdownFences(aiResult.content);
      reportId = randomUUID();
      const title = deriveTitle(markdownForReport);
      getDb()
        .prepare(
          `INSERT INTO game_reports (id, run_id, title, markdown, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(reportId, runId, title, markdownForReport, nowIso());
    }

    const next = nextPhase(input.phase);
    const updatedAt = nowIso();

    const tx = getDb().transaction(() => {
      getDb()
        .prepare(
          `UPDATE game_round_attempts
           SET response_text = ?, model = ?, status = 'success', duration_ms = ?
           WHERE id = ?`
        )
        .run(aiResult.content, aiResult.model, durationMs, attemptId);

      getDb()
        .prepare(
          `UPDATE game_runs
           SET phase = ?,
               status = ?,
               clarification = ?,
               requested_outputs_json = ?,
               report_id = COALESCE(?, report_id),
               updated_at = ?
           WHERE id = ?`
        )
        .run(
          next,
          next === "victory" ? "completed" : "active",
          clarification || run.clarification,
          JSON.stringify(requestedOutputs),
          reportId,
          updatedAt,
          runId
        );
    });
    tx();

    const parsed = parseRoundResult(
      input.phase,
      markdownForReport ?? aiResult.content,
      reportId
    );
    return { ...parsed, attempt };
  } catch (error) {
    const durationMs = Date.now() - started;
    const message = error instanceof Error ? error.message : "模型调用失败。";
    getDb()
      .prepare(
        `UPDATE game_round_attempts
         SET status = 'error', error_message = ?, duration_ms = ?
         WHERE id = ?`
      )
      .run(message, durationMs, attemptId);
    throw error;
  }
}
