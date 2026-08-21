import { randomUUID } from "node:crypto";
import type { Capability, CapabilityConfig, CapabilityStatus, RuntimeRequirement } from "@/lib/capability-types";
import { getDb } from "./db";

type CapabilityRow = {
  id: string;
  name: string;
  domain: string;
  description: string;
  status: CapabilityStatus;
  version: number;
  ownerId: string;
  ownerName: string;
  configJson: string;
  createdAt: string;
  updatedAt: string;
};

const defaultConfigs: Array<Omit<Capability, "ownerName" | "createdAt" | "updatedAt">> = [
  {
    id: "org-diagnosis",
    name: "组织诊断",
    domain: "组织与效能",
    description: "分析组织层级、管理幅度、岗位与人才结构，输出证据和改进建议。",
    status: "published",
    version: 2,
    ownerId: "demo-admin",
    config: {
      purpose: "帮助HRBP快速识别组织结构性问题，并形成可复核的诊断结论。",
      scenarios: ["组织调整前评估", "年度组织盘点", "组织效能复核"],
      runtimeRequirements: [
        { id: "org-structure", name: "组织架构", required: true, sources: ["system", "upload"], missingBehavior: "block" },
        { id: "reporting", name: "岗位与汇报关系", required: true, sources: ["system", "upload"], missingBehavior: "ask" },
        { id: "talent-data", name: "人才盘点数据", required: false, sources: ["system", "upload"], missingBehavior: "continue" }
      ],
      method: ["检查数据完整度", "分析组织层级与管理幅度", "识别岗位和人才结构风险", "生成证据与建议"],
      outputs: ["诊断摘要", "风险发现", "数据证据", "改进建议", "下一步行动"],
      knowledgeIds: ["kb-org-design"],
      toolIds: ["tool-hr-query", "tool-chart", "tool-report"],
      reviewRules: ["数据完整度低于75%时必须复核", "涉及个人评价或组织裁撤时不自动给出结论"]
    }
  },
  {
    id: "talent-review",
    name: "人才盘点复核",
    domain: "人才管理",
    description: "复核人才九宫格结果，检查证据、置信度和关键岗位覆盖。",
    status: "published",
    version: 1,
    ownerId: "demo-admin",
    config: {
      purpose: "让人才盘点结果具备统一口径、证据和人工复核路径。",
      scenarios: ["年度人才盘点", "关键岗位继任复核"],
      runtimeRequirements: [
        { id: "performance", name: "绩效结果", required: true, sources: ["system", "upload"], missingBehavior: "ask" },
        { id: "potential", name: "潜力评价", required: true, sources: ["system", "upload"], missingBehavior: "ask" },
        { id: "key-roles", name: "关键岗位清单", required: false, sources: ["system", "upload"], missingBehavior: "continue" },
        { id: "manager-review", name: "经理评价", required: false, sources: ["upload", "conversation"], missingBehavior: "continue" }
      ],
      method: ["校验评价证据", "识别低置信度结果", "检查关键岗位覆盖", "生成复核清单"],
      outputs: ["盘点摘要", "需复核人员", "证据缺口", "继任风险"],
      knowledgeIds: ["kb-talent-standard"],
      toolIds: ["tool-hr-query", "tool-chart"],
      reviewRules: ["所有个人标签必须由经理确认", "缺少最近绩效时标记为低证据"]
    }
  }
];

function mapRow(row: CapabilityRow): Capability {
  const raw = JSON.parse(row.configJson) as CapabilityConfig & { inputs?: string[] };
  const runtimeRequirements: RuntimeRequirement[] = raw.runtimeRequirements ?? (raw.inputs ?? []).map((name, index) => ({
    id: `legacy-${index}`,
    name,
    required: index < 2,
    sources: ["system", "upload"],
    missingBehavior: index < 2 ? "ask" : "continue"
  }));
  return { ...row, config: { ...raw, runtimeRequirements } };
}

export function ensureCapabilitySeeds() {
  const db = getDb();
  const now = new Date().toISOString();
  const insert = db.prepare(`INSERT OR IGNORE INTO capabilities
    (id, name, domain, description, status, version, owner_id, config_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const item of defaultConfigs) {
    insert.run(item.id, item.name, item.domain, item.description, item.status, item.version, item.ownerId, JSON.stringify(item.config), now, now);
  }
}

export function listCapabilities() {
  ensureCapabilitySeeds();
  const rows = getDb().prepare(`SELECT capabilities.id, capabilities.name, capabilities.domain,
    capabilities.description, capabilities.status, capabilities.version,
    capabilities.owner_id as ownerId, users.name as ownerName,
    capabilities.config_json as configJson, capabilities.created_at as createdAt,
    capabilities.updated_at as updatedAt FROM capabilities
    JOIN users ON users.id = capabilities.owner_id
    WHERE json_extract(capabilities.config_json, '$.game') IS NULL
    ORDER BY capabilities.updated_at DESC`).all() as CapabilityRow[];
  return rows.map(mapRow);
}

/**
 * `config.game` may only be written by `game-skills.ts`. General
 * capabilities (created/updated through this module) must never end up
 * with a `game` field, whether or not the caller's `CapabilityConfig`
 * happened to include one — this strips it unconditionally rather than
 * trusting the caller to omit it.
 *
 * Presence, not truthiness, is what matters: a `game` key set to `false`,
 * `0`, `""`, or `null` is still a *present* key that would flow into
 * `config_json` and confuse the `json_extract(config_json, '$.game')`
 * filters used elsewhere (e.g. it can make `listGameSkills()` pick up a
 * plain capability row and then throw when it fails to find a real
 * `visual`/`skill` payload). Checking `hasOwnProperty` instead of a truthy
 * `if (!config.game)` catches all of these. The input object itself is
 * never mutated — a shallow copy is stripped and returned instead.
 */
function stripGameField(config: CapabilityConfig): CapabilityConfig {
  if (!Object.prototype.hasOwnProperty.call(config, "game")) return config;
  const rest: CapabilityConfig & { game?: unknown } = { ...config };
  delete rest.game;
  return rest;
}

export function createCapability(input: Pick<Capability, "name" | "domain" | "description" | "config">, ownerId: string) {
  const id = randomUUID();
  const now = new Date().toISOString();
  getDb().prepare(`INSERT INTO capabilities
    (id, name, domain, description, status, version, owner_id, config_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'draft', 1, ?, ?, ?, ?)`)
    .run(id, input.name, input.domain, input.description, ownerId, JSON.stringify(stripGameField(input.config)), now, now);
  return id;
}

export function updateCapability(id: string, input: Pick<Capability, "name" | "domain" | "description" | "status" | "config">) {
  const db = getDb();
  // Game skill cards (see `src/lib/server/game-skills.ts`) share this table but
  // must only be edited through `updateGameSkill`. Treat them as "not found"
  // here so the general capability endpoint can never overwrite or strip
  // `config.game` from a game skill record.
  const existing = db.prepare(`SELECT config_json as configJson FROM capabilities WHERE id = ?`).get(id) as
    | { configJson: string }
    | undefined;
  if (!existing) return false;
  const existingConfig = JSON.parse(existing.configJson) as CapabilityConfig;
  if (existingConfig.game) return false;

  const result = db.prepare(`UPDATE capabilities SET name = ?, domain = ?, description = ?,
    status = ?, version = version + 1, config_json = ?, updated_at = ? WHERE id = ?`)
    .run(input.name, input.domain, input.description, input.status, JSON.stringify(stripGameField(input.config)), new Date().toISOString(), id);
  return result.changes > 0;
}
