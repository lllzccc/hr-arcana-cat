export const SKILL_CARD_ART = {
  identify: "/assets/cards/card-01.png?v=5",
  diagnose: "/assets/cards/card-02.png?v=5",
  attribution: "/assets/cards/card-03.png?v=5",
  action: "/assets/cards/card-04.png?v=5",
  standard: "/assets/cards/card-05.png?v=5",
  hrobot: "/assets/cards/card-06.png?v=5",
  leadership: "/assets/cards/card-07.png?v=5",
  org: "/assets/cards/card-08.png?v=5",
  cases: "/assets/cards/card-09.png?v=5",
  excel: "/assets/cards/card-10.png?v=5",
  chart: "/assets/cards/card-11.png?v=5",
  document: "/assets/cards/card-12.png?v=5"
} as const;

/** 战场左上头像与个人页共用：第一张卡牌里的猫。 */
export const PLAYER_AVATAR_ART = SKILL_CARD_ART.identify;

export function skillCardArt(skillId: string, fallback?: string) {
  return SKILL_CARD_ART[skillId as keyof typeof SKILL_CARD_ART] ?? fallback ?? SKILL_CARD_ART.identify;
}
