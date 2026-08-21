export type SkillCardKind = "ability" | "tool" | "knowledge";
export type GameRoundPhase = "strategy" | "clarify" | "output";
export type GameMaterialStatus = "parsing" | "ready" | "error";
export type GameRunPhase = GameRoundPhase | "victory";
export type GameRunStatus = "active" | "error" | "completed";
export type SkillOutputFormat = "markdown" | "html" | "pdf" | "spreadsheet";

export type GameCardVisual = {
  kind: SkillCardKind;
  cost: number;
  damage: number;
  artSheet: string;
  artPosition: string;
  iconKey: string;
};

export type SkillConfig = {
  role: string;
  prompt: string;
  materialRequirements: string[];
  steps: string[];
  outputRequirements: string[];
  guardrails: string[];
  defaultOutputFormat?: SkillOutputFormat;
  importedFrom?: {
    fileName: string;
    skillPath: string;
    importedAt: string;
    bundledFiles: string[];
  };
};

export type SkillCard = {
  id: string;
  name: string;
  description: string;
  version: number;
  status: "draft" | "published";
  visual: GameCardVisual;
  skill: SkillConfig;
  updatedAt: string;
};

/**
 * PATCH input: any non-empty subset of these four fields. Whichever fields
 * are supplied are merged onto the stored card, and the merged result is
 * fully re-validated before saving (see `updateGameSkill`).
 */
export type EditableSkillCard = Partial<Pick<SkillCard, "name" | "description" | "visual" | "skill">>;

export type GameMaterial = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: GameMaterialStatus;
  error: string | null;
  createdAt: string;
};

export type RoundResult = {
  phase: GameRoundPhase;
  attempt: number;
  summary: string;
  clarificationQuestion: string | null;
  confidence: "高" | "中" | "低";
  reportId: string | null;
};

export type GameRun = {
  id: string;
  userId: string;
  instruction: string;
  phase: GameRunPhase;
  status: GameRunStatus;
  skills: SkillCard[];
  materialIds: string[];
  clarification: string | null;
  requestedOutputs: string[];
  reportId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GameReport = {
  id: string;
  runId: string;
  title: string;
  markdown: string;
  createdAt: string;
};

export type CreateGameRunInput = {
  instruction: string;
  skillIds: string[];
  materialIds: string[];
};

export type ExecuteRoundInput = {
  phase: GameRoundPhase;
  clarification?: string;
  outputs?: string[];
};
