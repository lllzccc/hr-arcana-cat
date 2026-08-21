import { describe, expect, it } from "vitest";
import { PLAYER_AVATAR_ART, SKILL_CARD_ART, skillCardArt } from "@/lib/card-art";

describe("card-art", () => {
  it("uses the first skill card as the player avatar", () => {
    expect(PLAYER_AVATAR_ART).toBe(SKILL_CARD_ART.identify);
  });

  it("returns mapped art for known cards and falls back otherwise", () => {
    expect(skillCardArt("diagnose")).toBe(SKILL_CARD_ART.diagnose);
    expect(skillCardArt("unknown-card", "/fallback.png")).toBe("/fallback.png");
    expect(skillCardArt("unknown-card")).toBe(SKILL_CARD_ART.identify);
  });
});
