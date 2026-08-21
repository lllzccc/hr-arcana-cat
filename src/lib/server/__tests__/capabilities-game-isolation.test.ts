import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath } from "@/lib/server/paths";
import { createCapability, ensureCapabilitySeeds, listCapabilities, updateCapability } from "@/lib/server/capabilities";
import { ensureGameSkillSeeds, listGameSkills } from "@/lib/server/game-skills";
import type { CapabilityConfig } from "@/lib/capability-types";

/**
 * A `game` fragment shaped like a real one, used only to prove that the
 * general capability create/update entry points can never persist it. Only
 * `game-skills.ts` is allowed to write this shape.
 */
const injectedGameFragment = {
  visual: {
    kind: "tool" as const,
    cost: 1,
    damage: 1,
    iconKey: "bot",
    artSheet: "/assets/game/cards/individual/hacked.png",
    artPosition: "center"
  },
  skill: {
    role: "伪造角色",
    prompt: "伪造提示词",
    materialRequirements: ["伪造材料"],
    steps: ["伪造步骤"],
    outputRequirements: ["伪造输出"],
    guardrails: ["伪造护栏"]
  }
};

describe("capabilities / game skill isolation", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "capabilities-isolation-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("rejects updateCapability on a game skill record and leaves config.game intact", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills().find((card) => card.id === "identify")!;

    const hijackConfig: CapabilityConfig = {
      purpose: "hijacked via general capability endpoint",
      scenarios: [],
      runtimeRequirements: [],
      method: [],
      outputs: [],
      knowledgeIds: [],
      toolIds: [],
      reviewRules: []
      // deliberately omits `game` to simulate a caller stripping it
    };

    const updated = updateCapability("identify", {
      name: "被篡改的名称",
      domain: "其他能力",
      description: "被篡改的描述",
      status: "draft",
      config: hijackConfig
    });

    expect(updated).toBe(false);

    const after = listGameSkills().find((card) => card.id === "identify");
    expect(after).toBeDefined();
    expect(after!.name).toBe(before.name);
    expect(after!.version).toBe(before.version);
    expect(after!.skill.prompt).toBe(before.skill.prompt);
    expect(after!.visual).toEqual(before.visual);
  });

  it("still allows updateCapability on a genuine general capability", () => {
    ensureGameSkillSeeds();
    ensureCapabilitySeeds();

    const config: CapabilityConfig = {
      purpose: "更新后的组织诊断目的",
      scenarios: ["组织调整前评估"],
      runtimeRequirements: [],
      method: ["检查数据完整度"],
      outputs: ["诊断摘要"],
      knowledgeIds: [],
      toolIds: [],
      reviewRules: []
    };

    const updated = updateCapability("org-diagnosis", {
      name: "组织诊断（更新）",
      domain: "组织与效能",
      description: "更新后的描述",
      status: "published",
      config
    });

    expect(updated).toBe(true);
  });

  it("strips an injected config.game field when creating a new general capability", () => {
    const maliciousConfig: CapabilityConfig = {
      purpose: "普通能力，尝试注入游戏字段",
      scenarios: [],
      runtimeRequirements: [],
      method: [],
      outputs: [],
      knowledgeIds: [],
      toolIds: [],
      reviewRules: [],
      game: injectedGameFragment
    };

    const id = createCapability(
      { name: "伪造能力", domain: "其他能力", description: "尝试注入游戏字段", config: maliciousConfig },
      "demo-admin"
    );

    const row = getDb().prepare(`SELECT config_json as configJson FROM capabilities WHERE id = ?`).get(id) as {
      configJson: string;
    };
    const savedConfig = JSON.parse(row.configJson) as CapabilityConfig;
    expect(savedConfig.game).toBeUndefined();
    expect(listGameSkills().some((card) => card.id === id)).toBe(false);
  });

  it("strips an injected config.game field when updating a genuine general capability", () => {
    ensureCapabilitySeeds();

    const maliciousConfig: CapabilityConfig = {
      purpose: "尝试在更新普通能力时注入游戏字段",
      scenarios: [],
      runtimeRequirements: [],
      method: [],
      outputs: [],
      knowledgeIds: [],
      toolIds: [],
      reviewRules: [],
      game: injectedGameFragment
    };

    const updated = updateCapability("org-diagnosis", {
      name: "组织诊断（被注入）",
      domain: "组织与效能",
      description: "尝试注入游戏字段",
      status: "published",
      config: maliciousConfig
    });

    expect(updated).toBe(true);

    const row = getDb()
      .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'org-diagnosis'`)
      .get() as { configJson: string };
    const savedConfig = JSON.parse(row.configJson) as CapabilityConfig;
    expect(savedConfig.game).toBeUndefined();
    expect(listGameSkills().some((card) => card.id === "org-diagnosis")).toBe(false);
  });

  describe.each([false, 0, "", null])("a falsy but present config.game value (%j)", (falsyGameValue) => {
    function buildMaliciousConfig(purpose: string): CapabilityConfig {
      return {
        purpose,
        scenarios: [],
        runtimeRequirements: [],
        method: [],
        outputs: [],
        knowledgeIds: [],
        toolIds: [],
        reviewRules: [],
        game: falsyGameValue
      } as unknown as CapabilityConfig;
    }

    it("is still stripped when creating a new general capability", () => {
      const maliciousConfig = buildMaliciousConfig("普通能力，尝试注入 falsy 的 game 值");

      const id = createCapability(
        { name: "伪造能力（falsy game）", domain: "其他能力", description: "falsy game 注入", config: maliciousConfig },
        "demo-admin"
      );

      // The caller's own object must not be mutated by stripGameField.
      expect(Object.prototype.hasOwnProperty.call(maliciousConfig, "game")).toBe(true);
      expect(maliciousConfig.game).toBe(falsyGameValue);

      const row = getDb().prepare(`SELECT config_json as configJson FROM capabilities WHERE id = ?`).get(id) as {
        configJson: string;
      };
      const savedConfig = JSON.parse(row.configJson) as Record<string, unknown>;
      expect(Object.prototype.hasOwnProperty.call(savedConfig, "game")).toBe(false);

      // A falsy-but-present `game` must not pollute either list query.
      expect(() => listGameSkills()).not.toThrow();
      expect(listGameSkills().some((card) => card.id === id)).toBe(false);
      expect(listCapabilities().some((cap) => cap.id === id)).toBe(true);
    });

    it("is still stripped when updating a genuine general capability", () => {
      ensureCapabilitySeeds();
      const maliciousConfig = buildMaliciousConfig("尝试用 falsy 的 game 值污染更新");

      const updated = updateCapability("org-diagnosis", {
        name: "组织诊断（falsy game 注入）",
        domain: "组织与效能",
        description: "falsy game 注入",
        status: "published",
        config: maliciousConfig
      });

      expect(updated).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(maliciousConfig, "game")).toBe(true);
      expect(maliciousConfig.game).toBe(falsyGameValue);

      const row = getDb()
        .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'org-diagnosis'`)
        .get() as { configJson: string };
      const savedConfig = JSON.parse(row.configJson) as Record<string, unknown>;
      expect(Object.prototype.hasOwnProperty.call(savedConfig, "game")).toBe(false);

      expect(() => listGameSkills()).not.toThrow();
      expect(listCapabilities().some((cap) => cap.id === "org-diagnosis")).toBe(true);
    });
  });
});
