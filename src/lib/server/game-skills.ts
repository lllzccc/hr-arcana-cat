import { randomUUID } from "node:crypto";
import type { CapabilityConfig } from "@/lib/capability-types";
import type { EditableSkillCard, GameCardVisual, SkillCard, SkillCardKind, SkillConfig, SkillOutputFormat } from "@/lib/game-types";
import { LOCAL_GAME_USER_ID } from "./local-user";
import { getDb } from "./db";

export class GameSkillNotFoundError extends Error {
  status = 404;

  constructor(id: string) {
    super(`未找到技能卡：${id}`);
    this.name = "GameSkillNotFoundError";
  }
}

export class GameSkillValidationError extends Error {
  status = 400;

  constructor(message = "技能卡数据不完整或格式不正确。") {
    super(message);
    this.name = "GameSkillValidationError";
  }
}

type GameSkillRow = {
  id: string;
  name: string;
  description: string;
  version: number;
  status: "draft" | "published";
  configJson: string;
  updatedAt: string;
};

type SkillSeed = {
  id: string;
  name: string;
  description: string;
  domain: string;
  visual: GameCardVisual;
  skill: SkillConfig;
};

const VALID_KINDS: SkillCardKind[] = ["ability", "tool", "knowledge"];
const VALID_OUTPUT_FORMATS: SkillOutputFormat[] = ["markdown", "html", "pdf", "spreadsheet"];

const seeds: SkillSeed[] = [
  {
    id: "identify",
    name: "人才识别",
    description: "识别高风险人才及关键群体",
    domain: "人才管理",
    visual: {
      kind: "ability",
      cost: 2,
      damage: 18,
      iconKey: "target",
      artSheet: "/assets/game/cards/individual/talent-identify.png",
      artPosition: "center"
    },
    skill: {
      role: "人才识别顾问",
      prompt: "依据所选材料识别符合条件的高风险人才及关键人群，并说明识别依据。",
      materialRequirements: ["人员基础信息", "绩效或人才盘点记录"],
      steps: ["检查材料完整度", "筛选候选人群", "标注识别依据", "标注置信度"],
      outputRequirements: ["候选人群名单", "识别依据", "置信度", "待人工确认事项"],
      guardrails: ["不得仅凭单一指标下结论", "不得使用敏感个人属性作判断"]
    }
  },
  {
    id: "diagnose",
    name: "风险诊断",
    description: "分析流失风险与驱动因素",
    domain: "人才管理",
    visual: {
      kind: "ability",
      cost: 3,
      damage: 24,
      iconKey: "radar",
      artSheet: "/assets/game/cards/individual/risk-diagnosis.png",
      artPosition: "center"
    },
    skill: {
      role: "人才风险诊断顾问",
      prompt: "依据所选材料识别有事实支持的风险信号，区分事实、推断和未知信息。",
      materialRequirements: ["人员基础信息", "绩效或人才盘点记录"],
      steps: ["检查材料完整度", "识别风险信号", "关联证据", "标注置信度"],
      outputRequirements: ["风险发现", "证据来源", "置信度", "待人工确认事项"],
      guardrails: ["不得仅凭单一指标预测离职", "不得使用敏感个人属性作判断"]
    }
  },
  {
    id: "attribution",
    name: "原因归因",
    description: "定位关键流失驱动因素",
    domain: "人才管理",
    visual: {
      kind: "ability",
      cost: 2,
      damage: 20,
      iconKey: "brain-circuit",
      artSheet: "/assets/game/cards/individual/cause-attribution.png",
      artPosition: "center"
    },
    skill: {
      role: "流失原因归因顾问",
      prompt: "结合已识别的风险人群与相关材料，定位关键流失驱动因素并给出证据链。",
      materialRequirements: ["风险人群名单", "绩效或调研反馈"],
      steps: ["梳理候选驱动因素", "关联证据", "排除弱相关因素", "标注置信度"],
      outputRequirements: ["关键驱动因素", "证据链", "置信度"],
      guardrails: ["不得将单一访谈作为唯一证据", "不得输出因果结论，仅输出相关性"]
    }
  },
  {
    id: "action",
    name: "干预建议",
    description: "生成管理者干预方案",
    domain: "人才管理",
    visual: {
      kind: "ability",
      cost: 2,
      damage: 20,
      iconKey: "briefcase-business",
      artSheet: "/assets/game/cards/individual/intervention.png",
      artPosition: "center"
    },
    skill: {
      role: "管理者干预建议顾问",
      prompt: "基于已确认的风险与归因结果，为管理者生成可执行的干预方案。",
      materialRequirements: ["风险发现", "归因结果"],
      steps: ["匹配可用干预手段", "评估可行性", "生成分步方案", "标注负责人建议"],
      outputRequirements: ["干预方案", "优先级", "预期效果", "需人工复核事项"],
      guardrails: ["不得建议绕过既定人事流程", "涉及薪酬或人事调整须提示人工复核"]
    }
  },
  {
    id: "standard",
    name: "人才标准",
    description: "按内部人才标准校准结论",
    domain: "组织与效能",
    visual: {
      kind: "knowledge",
      cost: 2,
      damage: 15,
      iconKey: "shield-check",
      artSheet: "/assets/game/cards/individual/talent-standard.png",
      artPosition: "center"
    },
    skill: {
      role: "人才标准校准顾问",
      prompt: "依据内部人才标准校准分析结论，标注与标准的匹配或偏差。",
      materialRequirements: ["内部人才标准文档", "待校准结论"],
      steps: ["加载人才标准", "逐项比对结论", "标注匹配与偏差", "给出校准建议"],
      outputRequirements: ["校准结果", "偏差说明", "引用条款"],
      guardrails: ["标准缺失时须明确说明", "不得擅自修改标准口径"]
    }
  },
  {
    id: "leadership",
    name: "领导力模型",
    description: "调用公司领导力模型",
    domain: "组织与效能",
    visual: {
      kind: "knowledge",
      cost: 2,
      damage: 15,
      iconKey: "users",
      artSheet: "/assets/game/cards/individual/leadership-model.png",
      artPosition: "center"
    },
    skill: {
      role: "领导力模型顾问",
      prompt: "调用公司领导力模型评估相关人才，说明模型维度和评分依据。",
      materialRequirements: ["领导力模型定义", "被评估人材料"],
      steps: ["加载领导力维度", "逐维度评估", "关联证据", "标注置信度"],
      outputRequirements: ["维度评分", "证据说明", "发展建议"],
      guardrails: ["证据不足的维度须标注低置信度", "不得给出单一综合评级替代维度分析"]
    }
  },
  {
    id: "org",
    name: "组织诊断",
    description: "使用组织诊断框架",
    domain: "组织与效能",
    visual: {
      kind: "knowledge",
      cost: 2,
      damage: 16,
      iconKey: "radar",
      artSheet: "/assets/game/cards/individual/org-diagnosis.png",
      artPosition: "center"
    },
    skill: {
      role: "组织诊断顾问",
      prompt: "使用组织诊断框架分析组织结构、管理幅度与岗位设置问题。",
      materialRequirements: ["组织架构数据", "岗位与汇报关系"],
      steps: ["检查数据完整度", "分析管理幅度", "识别结构性风险", "生成改进建议"],
      outputRequirements: ["诊断摘要", "结构性风险", "改进建议"],
      guardrails: ["数据完整度不足须先提示补充", "不得直接建议组织裁撤"]
    }
  },
  {
    id: "cases",
    name: "历史案例",
    description: "参考历史干预案例",
    domain: "组织与效能",
    visual: {
      kind: "knowledge",
      cost: 1,
      damage: 12,
      iconKey: "file-text",
      artSheet: "/assets/game/cards/individual/history-cases.png",
      artPosition: "center"
    },
    skill: {
      role: "历史案例参考顾问",
      prompt: "检索并参考历史干预案例，为当前分析提供可比对的先例。",
      materialRequirements: ["历史案例库", "当前分析主题"],
      steps: ["检索相关案例", "评估相似度", "提炼可借鉴做法", "标注适用限制"],
      outputRequirements: ["相关案例列表", "可借鉴做法", "适用限制"],
      guardrails: ["案例年代过久须提示时效性风险", "不得直接照搬历史方案而不做适配"]
    }
  },
  {
    id: "hrobot",
    name: "HRobot数据",
    description: "连接组织与人才数据",
    domain: "数据工具",
    visual: {
      kind: "tool",
      cost: 1,
      damage: 12,
      iconKey: "bot",
      artSheet: "/assets/game/cards/individual/hrobot-data.png",
      artPosition: "center"
    },
    skill: {
      role: "组织与人才数据连接顾问",
      prompt: "通过 HRobot 连接器读取所需的组织与人才数据，并说明数据来源与时效。",
      materialRequirements: ["数据查询范围", "访问权限确认"],
      steps: ["确认查询范围", "调用数据连接器", "校验数据完整度", "标注数据时效"],
      outputRequirements: ["查询结果摘要", "数据来源", "数据时效"],
      guardrails: ["超出授权范围的数据不得读取", "数据缺失须明确说明而非臆测"]
    }
  },
  {
    id: "excel",
    name: "Excel解析",
    description: "解析表格与指标字段",
    domain: "数据工具",
    visual: {
      kind: "tool",
      cost: 1,
      damage: 10,
      iconKey: "file-spreadsheet",
      artSheet: "/assets/game/cards/individual/excel-parser.png",
      artPosition: "center"
    },
    skill: {
      role: "表格解析顾问",
      prompt: "解析上传的表格文件，提取指标字段并校验数据质量。",
      materialRequirements: ["Excel或CSV文件"],
      steps: ["识别表头与字段", "校验数据类型", "标记异常值", "输出结构化数据"],
      outputRequirements: ["结构化数据表", "异常值清单", "字段说明"],
      guardrails: ["无法识别的字段须标注而非猜测含义", "异常值不得自动删除，须提示人工确认"]
    }
  },
  {
    id: "chart",
    name: "图表生成",
    description: "生成分析图表",
    domain: "数据工具",
    visual: {
      kind: "tool",
      cost: 1,
      damage: 10,
      iconKey: "radar",
      artSheet: "/assets/game/cards/individual/chart-generator.png",
      artPosition: "center"
    },
    skill: {
      role: "分析图表生成顾问",
      prompt: "基于已确认的结构化数据生成分析图表，说明图表类型选择依据。",
      materialRequirements: ["结构化数据", "图表用途说明"],
      steps: ["确认数据维度", "选择图表类型", "生成图表", "标注数据来源"],
      outputRequirements: ["图表", "图表说明", "数据来源标注"],
      guardrails: ["不得省略坐标轴或单位说明", "样本量过小须提示解读风险"]
    }
  },
  {
    id: "document",
    name: "文档生成",
    description: "生成正式交付文档",
    domain: "数据工具",
    visual: {
      kind: "tool",
      cost: 1,
      damage: 10,
      iconKey: "file-text",
      artSheet: "/assets/game/cards/individual/document-generator.png",
      artPosition: "center"
    },
    skill: {
      role: "交付文档生成顾问",
      prompt: "将已确认的分析结果整理为正式交付文档，符合既定格式要求。",
      materialRequirements: ["已确认的分析结果", "文档格式要求"],
      steps: ["匹配文档模板", "填充分析内容", "校验格式规范", "标注生成时间"],
      outputRequirements: ["交付文档", "使用的模板", "生成时间"],
      guardrails: ["未经确认的结论不得写入正式文档", "须标注文档为AI生成待复核"]
    }
  }
];

function buildConfig(visual: GameCardVisual, skill: SkillConfig): CapabilityConfig {
  return {
    purpose: skill.prompt,
    scenarios: [],
    runtimeRequirements: [],
    method: skill.steps,
    outputs: skill.outputRequirements,
    knowledgeIds: [],
    toolIds: [],
    reviewRules: skill.guardrails,
    game: { visual, skill }
  };
}

const EDITABLE_FIELDS = ["name", "description", "visual", "skill"] as const;
type EditableField = (typeof EDITABLE_FIELDS)[number];

function isEditableField(key: string): key is EditableField {
  return (EDITABLE_FIELDS as readonly string[]).includes(key);
}

function hasOwnField(obj: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * Validates the *shape* of an incoming PATCH payload only: it must be a
 * plain object, contain at least one field, and contain only fields from
 * `name|description|visual|skill`. It does not validate field contents —
 * that happens once the patch has been merged onto the stored card (see
 * `assertCompleteSkillCardFields`), so partial updates are never validated
 * against a fabricated "blank" value for the fields the caller omitted.
 */
function assertValidPatchShape(patch: unknown): asserts patch is EditableSkillCard {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new GameSkillValidationError("请提供 name、description、visual、skill 中至少一个字段。");
  }
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    throw new GameSkillValidationError("请提供 name、description、visual、skill 中至少一个字段。");
  }
  const unknownKeys = keys.filter((key) => !isEditableField(key));
  if (unknownKeys.length > 0) {
    throw new GameSkillValidationError(`不支持的字段：${unknownKeys.join("、")}`);
  }
}

function assertNonBlankString(value: unknown, message: string) {
  if (typeof value !== "string" || !value.trim()) throw new GameSkillValidationError(message);
}

function assertNonBlankArray(value: unknown, label: string) {
  if (!Array.isArray(value)) throw new GameSkillValidationError(`${label}必须是字符串数组。`);
  for (const item of value) {
    assertNonBlankString(item, `${label}不能包含空白项。`);
  }
}

function validateVisual(input: unknown): asserts input is GameCardVisual {
  if (!input || typeof input !== "object") throw new GameSkillValidationError("视觉配置不能为空。");
  const visual = input as GameCardVisual;
  if (!VALID_KINDS.includes(visual.kind)) {
    throw new GameSkillValidationError(`无效的卡牌类型：${String(visual.kind)}`);
  }
  if (typeof visual.cost !== "number" || Number.isNaN(visual.cost) || visual.cost < 0) {
    throw new GameSkillValidationError("费用必须是不小于0的数字。");
  }
  if (typeof visual.damage !== "number" || Number.isNaN(visual.damage) || visual.damage < 0) {
    throw new GameSkillValidationError("解决度必须是不小于0的数字。");
  }
  assertNonBlankString(visual.artSheet, "卡牌插画路径不能为空。");
  assertNonBlankString(visual.artPosition, "卡牌插画定位不能为空。");
  assertNonBlankString(visual.iconKey, "图标标识不能为空。");
}

function validateSkill(input: unknown): asserts input is SkillConfig {
  if (!input || typeof input !== "object") throw new GameSkillValidationError("技能配置不能为空。");
  const skill = input as SkillConfig;
  assertNonBlankString(skill.role, "技能角色不能为空。");
  assertNonBlankString(skill.prompt, "提示词不能为空。");
  assertNonBlankArray(skill.materialRequirements, "材料要求");
  assertNonBlankArray(skill.steps, "执行步骤");
  assertNonBlankArray(skill.outputRequirements, "输出要求");
  assertNonBlankArray(skill.guardrails, "护栏规则");
  if (skill.defaultOutputFormat !== undefined && !VALID_OUTPUT_FORMATS.includes(skill.defaultOutputFormat)) {
    throw new GameSkillValidationError("默认产物格式不受支持。");
  }
}

export type ImportedGameSkillInput = {
  name: string;
  description: string;
  instructions: string;
  fileName: string;
  skillPath: string;
  bundledFiles: string[];
  defaultOutputFormat: SkillOutputFormat;
};

function slugifySkillId(value: string) {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
  return slug || "imported-skill";
}

function skillConfigFromImport(input: ImportedGameSkillInput, importedAt: string): SkillConfig {
  return {
    role: `${input.name} 专业顾问`,
    prompt: input.instructions,
    materialRequirements: [],
    steps: ["遵循导入的 SKILL.md 执行流程", "核验输入材料", "按产物契约生成结果"],
    outputRequirements: [`生成 ${input.defaultOutputFormat} 格式产物`, "保留证据与复核说明"],
    guardrails: ["不得超出 SKILL.md 声明的能力边界", "证据不足时必须明确提示人工复核"],
    defaultOutputFormat: input.defaultOutputFormat,
    importedFrom: {
      fileName: input.fileName,
      skillPath: input.skillPath,
      importedAt,
      bundledFiles: input.bundledFiles
    }
  };
}

export function createImportedGameSkills(inputs: ImportedGameSkillInput[]): SkillCard[] {
  if (!inputs.length) throw new GameSkillValidationError("ZIP 中没有找到 SKILL.md。");
  const db = getDb();
  const now = new Date().toISOString();
  const insert = db.prepare(`INSERT INTO capabilities
    (id, name, domain, description, status, version, owner_id, config_json, created_at, updated_at)
    VALUES (?, ?, '导入 Skill', ?, 'published', 1, ?, ?, ?, ?)`);
  const createdIds: string[] = [];
  db.transaction(() => {
    for (const input of inputs) {
      assertNonBlankString(input.name, "导入 Skill 的名称不能为空。");
      assertNonBlankString(input.instructions, "SKILL.md 内容不能为空。");
      const id = `${slugifySkillId(input.name)}-${randomUUID().slice(0, 8)}`;
      const visual: GameCardVisual = {
        kind: "ability", cost: 2, damage: 16, iconKey: "file-text",
        artSheet: "/assets/game/cards/individual/document-generator.png", artPosition: "center"
      };
      const skill = skillConfigFromImport(input, now);
      insert.run(id, input.name.trim(), input.description.trim() || "从 SKILL.md 导入的专业能力", LOCAL_GAME_USER_ID, JSON.stringify(buildConfig(visual, skill)), now, now);
      createdIds.push(id);
    }
  })();
  const all = listGameSkills();
  return createdIds.map((id) => all.find((card) => card.id === id) as SkillCard);
}

/** Overwrites an existing card's skill content from one parsed SKILL.md package. */
export function applyImportedSkillToCard(id: string, input: ImportedGameSkillInput): SkillCard {
  assertNonBlankString(input.name, "导入 Skill 的名称不能为空。");
  assertNonBlankString(input.instructions, "SKILL.md 内容不能为空。");
  const existing = listGameSkills().find((card) => card.id === id);
  if (!existing) throw new GameSkillNotFoundError(id);
  const now = new Date().toISOString();
  return updateGameSkill(id, {
    name: input.name.trim(),
    description: input.description.trim() || existing.description,
    visual: existing.visual,
    skill: skillConfigFromImport(input, now)
  });
}

type CompleteSkillCardFields = {
  name: string;
  description: string;
  visual: GameCardVisual;
  skill: SkillConfig;
};

/**
 * Validates a *complete* candidate skill card (post-merge for writes, or
 * freshly parsed from storage for reads). Used by both `updateGameSkill`
 * (before saving) and `mapGameSkillRow` (before returning stored data), so
 * corrupted or hand-edited rows can never be silently surfaced as valid
 * `SkillCard`s. Every field is validated as-is — including an explicit
 * `null`, which fails validation rather than being treated as "not
 * provided" (that distinction is `updateGameSkill`'s job, before this is
 * ever called; see the own-property merge in `updateGameSkill`).
 */
function assertCompleteSkillCardFields(
  fields: { name: unknown; description: unknown; visual: unknown; skill: unknown },
  contextId?: string
): asserts fields is CompleteSkillCardFields {
  const prefix = contextId ? `技能卡 ${contextId} 的` : "";
  assertNonBlankString(fields.name, `${prefix}名称不能为空。`);
  assertNonBlankString(fields.description, `${prefix}描述不能为空。`);
  validateVisual(fields.visual);
  validateSkill(fields.skill);
}

function mapGameSkillRow(row: GameSkillRow): SkillCard {
  const raw = JSON.parse(row.configJson) as CapabilityConfig;
  if (!raw.game) throw new GameSkillValidationError(`技能卡 ${row.id} 缺少游戏配置（config.game）。`);
  const fields = {
    name: row.name,
    description: row.description,
    visual: raw.game.visual,
    skill: raw.game.skill
  };
  assertCompleteSkillCardFields(fields, row.id);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    version: row.version,
    status: row.status,
    visual: fields.visual,
    skill: fields.skill,
    updatedAt: row.updatedAt
  };
}

export function ensureGameSkillSeeds(): void {
  const db = getDb();
  const now = new Date().toISOString();
  const insert = db.prepare(`INSERT OR IGNORE INTO capabilities
    (id, name, domain, description, status, version, owner_id, config_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'published', 1, ?, ?, ?, ?)`);
  for (const seed of seeds) {
    insert.run(
      seed.id,
      seed.name,
      seed.domain,
      seed.description,
      LOCAL_GAME_USER_ID,
      JSON.stringify(buildConfig(seed.visual, seed.skill)),
      now,
      now
    );
  }
}

export function listGameSkills(): SkillCard[] {
  ensureGameSkillSeeds();
  const rows = getDb()
    .prepare(`SELECT id, name, description, version, status,
      config_json as configJson, updated_at as updatedAt
      FROM capabilities
      WHERE json_extract(config_json, '$.game') IS NOT NULL
      ORDER BY id ASC`)
    .all() as GameSkillRow[];
  return rows.map(mapGameSkillRow);
}

export function updateGameSkill(id: string, patch: EditableSkillCard): SkillCard {
  assertValidPatchShape(patch);

  const db = getDb();
  const existingRow = db
    .prepare(`SELECT id, name, description, version, status,
      config_json as configJson, updated_at as updatedAt
      FROM capabilities
      WHERE id = ? AND json_extract(config_json, '$.game') IS NOT NULL`)
    .get(id) as GameSkillRow | undefined;
  if (!existingRow) throw new GameSkillNotFoundError(id);

  const existing = mapGameSkillRow(existingRow);
  // Own-property checks (not `??`): a field the caller explicitly set to
  // `null` counts as "provided" and must fail validation below, rather than
  // silently falling back to the stored value the way `??` would.
  const merged: { name: unknown; description: unknown; visual: unknown; skill: unknown } = {
    name: hasOwnField(patch, "name") ? patch.name : existing.name,
    description: hasOwnField(patch, "description") ? patch.description : existing.description,
    visual: hasOwnField(patch, "visual") ? patch.visual : existing.visual,
    skill: hasOwnField(patch, "skill") ? patch.skill : existing.skill
  };
  assertCompleteSkillCardFields(merged);

  const raw = JSON.parse(existingRow.configJson) as CapabilityConfig;
  const nextConfig: CapabilityConfig = {
    ...raw,
    purpose: merged.skill.prompt,
    method: merged.skill.steps,
    outputs: merged.skill.outputRequirements,
    reviewRules: merged.skill.guardrails,
    game: { visual: merged.visual, skill: merged.skill }
  };

  const now = new Date().toISOString();
  db.prepare(`UPDATE capabilities
    SET name = ?, description = ?, config_json = ?, version = version + 1, updated_at = ?
    WHERE id = ?`)
    .run(merged.name, merged.description, JSON.stringify(nextConfig), now, id);

  const updatedRow = db
    .prepare(`SELECT id, name, description, version, status,
      config_json as configJson, updated_at as updatedAt
      FROM capabilities WHERE id = ?`)
    .get(id) as GameSkillRow;
  return mapGameSkillRow(updatedRow);
}
