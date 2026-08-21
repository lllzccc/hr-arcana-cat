import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDbForTests } from "@/lib/server/db";
import { setTestDbPath } from "@/lib/server/paths";
import {
  GameSkillNotFoundError,
  GameSkillValidationError,
  ensureGameSkillSeeds,
  listGameSkills,
  updateGameSkill
} from "@/lib/server/game-skills";
import { LOCAL_GAME_USER_ID, getLocalGameUser } from "@/lib/server/local-user";
import type { EditableSkillCard, GameCardVisual, SkillCard } from "@/lib/game-types";

function toPatch(card: SkillCard): EditableSkillCard {
  return {
    name: card.name,
    description: card.description,
    visual: card.visual,
    skill: card.skill
  };
}

/**
 * Source of truth: the twelve battle cards defined in
 * `src/components/game/battle-workspace.tsx` (id/kind/cost/damage/artSheet),
 * plus the `iconKey`/`artPosition` chosen when the seeds were authored in
 * `src/lib/server/game-skills.ts`. Every field is asserted per-card so a
 * regression in any single card's visual configuration is caught.
 */
const EXPECTED_SEED_VISUALS: Record<string, GameCardVisual> = {
  identify: {
    kind: "ability",
    cost: 2,
    damage: 18,
    iconKey: "target",
    artSheet: "/assets/game/cards/individual/talent-identify.png",
    artPosition: "center"
  },
  diagnose: {
    kind: "ability",
    cost: 3,
    damage: 24,
    iconKey: "radar",
    artSheet: "/assets/game/cards/individual/risk-diagnosis.png",
    artPosition: "center"
  },
  attribution: {
    kind: "ability",
    cost: 2,
    damage: 20,
    iconKey: "brain-circuit",
    artSheet: "/assets/game/cards/individual/cause-attribution.png",
    artPosition: "center"
  },
  action: {
    kind: "ability",
    cost: 2,
    damage: 20,
    iconKey: "briefcase-business",
    artSheet: "/assets/game/cards/individual/intervention.png",
    artPosition: "center"
  },
  standard: {
    kind: "knowledge",
    cost: 2,
    damage: 15,
    iconKey: "shield-check",
    artSheet: "/assets/game/cards/individual/talent-standard.png",
    artPosition: "center"
  },
  leadership: {
    kind: "knowledge",
    cost: 2,
    damage: 15,
    iconKey: "users",
    artSheet: "/assets/game/cards/individual/leadership-model.png",
    artPosition: "center"
  },
  org: {
    kind: "knowledge",
    cost: 2,
    damage: 16,
    iconKey: "radar",
    artSheet: "/assets/game/cards/individual/org-diagnosis.png",
    artPosition: "center"
  },
  cases: {
    kind: "knowledge",
    cost: 1,
    damage: 12,
    iconKey: "file-text",
    artSheet: "/assets/game/cards/individual/history-cases.png",
    artPosition: "center"
  },
  hrobot: {
    kind: "tool",
    cost: 1,
    damage: 12,
    iconKey: "bot",
    artSheet: "/assets/game/cards/individual/hrobot-data.png",
    artPosition: "center"
  },
  excel: {
    kind: "tool",
    cost: 1,
    damage: 10,
    iconKey: "file-spreadsheet",
    artSheet: "/assets/game/cards/individual/excel-parser.png",
    artPosition: "center"
  },
  chart: {
    kind: "tool",
    cost: 1,
    damage: 10,
    iconKey: "radar",
    artSheet: "/assets/game/cards/individual/chart-generator.png",
    artPosition: "center"
  },
  document: {
    kind: "tool",
    cost: 1,
    damage: 10,
    iconKey: "file-text",
    artSheet: "/assets/game/cards/individual/document-generator.png",
    artPosition: "center"
  }
};

describe("game-skills", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "game-skills-test-"));
    setTestDbPath(path.join(tmpDir, "test.db"));
    resetDbForTests();
  });

  afterEach(() => {
    resetDbForTests();
    setTestDbPath(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("seeds the twelve visible battle cards once", () => {
    ensureGameSkillSeeds();
    ensureGameSkillSeeds();
    expect(listGameSkills()).toHaveLength(12);
  });

  it("matches the battle-workspace visual definition for every one of the twelve seeded cards", () => {
    ensureGameSkillSeeds();
    const cards = listGameSkills();
    const expectedIds = Object.keys(EXPECTED_SEED_VISUALS);

    expect(cards.map((card) => card.id).sort()).toEqual([...expectedIds].sort());

    for (const id of expectedIds) {
      const card = cards.find((item) => item.id === id);
      expect(card, `missing seeded card: ${id}`).toBeDefined();
      expect(card!.visual, `visual mismatch for card: ${id}`).toEqual(EXPECTED_SEED_VISUALS[id]);
    }
  });

  it("increments the version when a skill is edited", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills().find((card) => card.id === "identify")!;
    const after = updateGameSkill("identify", {
      name: before.name,
      description: before.description,
      visual: before.visual,
      skill: { ...before.skill, prompt: "只依据材料识别目标人群。" }
    });
    expect(after.version).toBe(before.version + 1);
    expect(after.skill.prompt).toContain("只依据材料");
  });

  it("throws a not-found error for an unknown skill id", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills()[0];
    expect(() => updateGameSkill("unknown-skill", toPatch(before))).toThrow(GameSkillNotFoundError);
  });

  it("rejects a blank name", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills()[0];
    expect(() => updateGameSkill(before.id, { ...toPatch(before), name: "   " })).toThrow(
      GameSkillValidationError
    );
  });

  it("rejects a blank prompt", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills()[0];
    expect(() =>
      updateGameSkill(before.id, { ...toPatch(before), skill: { ...before.skill, prompt: "  " } })
    ).toThrow(GameSkillValidationError);
  });

  it("rejects an invalid visual kind", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills()[0];
    expect(() =>
      updateGameSkill(before.id, {
        ...toPatch(before),
        visual: { ...before.visual, kind: "invalid" as never }
      })
    ).toThrow(GameSkillValidationError);
  });

  it("rejects arrays containing blank entries", () => {
    ensureGameSkillSeeds();
    const before = listGameSkills()[0];
    expect(() =>
      updateGameSkill(before.id, {
        ...toPatch(before),
        skill: { ...before.skill, steps: [...before.skill.steps, "  "] }
      })
    ).toThrow(GameSkillValidationError);
  });

  it("exposes the local demo admin user for audit ownership", () => {
    ensureGameSkillSeeds();
    expect(LOCAL_GAME_USER_ID).toBe("demo-admin");
    expect(getLocalGameUser().id).toBe("demo-admin");
  });

  describe("partial patch semantics", () => {
    it("accepts a patch containing only the name field and leaves other fields untouched", () => {
      ensureGameSkillSeeds();
      const before = listGameSkills().find((card) => card.id === "identify")!;

      const after = updateGameSkill("identify", { name: "人才识别（重命名）" });

      expect(after.name).toBe("人才识别（重命名）");
      expect(after.description).toBe(before.description);
      expect(after.visual).toEqual(before.visual);
      expect(after.skill).toEqual(before.skill);
      expect(after.version).toBe(before.version + 1);
    });

    it("accepts a patch containing only the skill field", () => {
      ensureGameSkillSeeds();
      const before = listGameSkills().find((card) => card.id === "diagnose")!;

      const after = updateGameSkill("diagnose", {
        skill: { ...before.skill, prompt: "仅更新提示词，其余字段保持不变。" }
      });

      expect(after.name).toBe(before.name);
      expect(after.description).toBe(before.description);
      expect(after.visual).toEqual(before.visual);
      expect(after.skill.prompt).toBe("仅更新提示词，其余字段保持不变。");
    });

    it("rejects an empty patch object", () => {
      ensureGameSkillSeeds();
      expect(() => updateGameSkill("identify", {})).toThrow(GameSkillValidationError);
    });

    it("rejects a patch containing an unknown field", () => {
      ensureGameSkillSeeds();
      expect(() =>
        updateGameSkill("identify", { extra: "not allowed" } as unknown as EditableSkillCard)
      ).toThrow(GameSkillValidationError);
    });

    it("still rejects an unknown id when the patch itself is a valid partial subset", () => {
      ensureGameSkillSeeds();
      expect(() => updateGameSkill("unknown-skill", { name: "x" })).toThrow(GameSkillNotFoundError);
    });

    it.each(["name", "description", "visual", "skill"] as const)(
      "rejects an explicit null for %s instead of treating it as omitted",
      (field) => {
        ensureGameSkillSeeds();
        const before = listGameSkills().find((card) => card.id === "identify")!;

        expect(() =>
          updateGameSkill("identify", { [field]: null } as unknown as EditableSkillCard)
        ).toThrow(GameSkillValidationError);

        const after = listGameSkills().find((card) => card.id === "identify")!;
        expect(after.version).toBe(before.version);
        expect(after).toEqual(before);
      }
    );
  });

  describe("strict validation on database-to-SkillCard mapping", () => {
    it("throws instead of silently returning a card with a corrupted blank name", () => {
      ensureGameSkillSeeds();
      getDb().prepare(`UPDATE capabilities SET name = '' WHERE id = 'identify'`).run();

      expect(() => listGameSkills()).toThrow(GameSkillValidationError);
    });

    it("throws instead of silently returning a card with a corrupted blank prompt", () => {
      ensureGameSkillSeeds();
      const db = getDb();
      const row = db
        .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'identify'`)
        .get() as { configJson: string };
      const config = JSON.parse(row.configJson);
      config.game.skill.prompt = "   ";
      db.prepare(`UPDATE capabilities SET config_json = ? WHERE id = 'identify'`).run(JSON.stringify(config));

      expect(() => listGameSkills()).toThrow(GameSkillValidationError);
    });

    it("throws instead of silently returning a card with an invalid stored visual kind", () => {
      ensureGameSkillSeeds();
      const db = getDb();
      const row = db
        .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'identify'`)
        .get() as { configJson: string };
      const config = JSON.parse(row.configJson);
      config.game.visual.kind = "invalid";
      db.prepare(`UPDATE capabilities SET config_json = ? WHERE id = 'identify'`).run(JSON.stringify(config));

      expect(() => listGameSkills()).toThrow(GameSkillValidationError);
    });

    it("throws instead of silently returning a card with a blank entry in a stored array", () => {
      ensureGameSkillSeeds();
      const db = getDb();
      const row = db
        .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'identify'`)
        .get() as { configJson: string };
      const config = JSON.parse(row.configJson);
      config.game.skill.steps = [...config.game.skill.steps, "   "];
      db.prepare(`UPDATE capabilities SET config_json = ? WHERE id = 'identify'`).run(JSON.stringify(config));

      expect(() => listGameSkills()).toThrow(GameSkillValidationError);
    });

    it("throws instead of silently returning a card missing a required skill field", () => {
      ensureGameSkillSeeds();
      const db = getDb();
      const row = db
        .prepare(`SELECT config_json as configJson FROM capabilities WHERE id = 'identify'`)
        .get() as { configJson: string };
      const config = JSON.parse(row.configJson);
      delete config.game.skill.role;
      db.prepare(`UPDATE capabilities SET config_json = ? WHERE id = 'identify'`).run(JSON.stringify(config));

      expect(() => listGameSkills()).toThrow(GameSkillValidationError);
    });
  });
});
