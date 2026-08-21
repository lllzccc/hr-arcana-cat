export const ACTOR_FRAME_COUNT = 8;
export const ACTOR_FPS = 4;
export const ACTOR_CLIP_MS = Math.round((ACTOR_FRAME_COUNT / ACTOR_FPS) * 1000);

export const HERO_CLIPS = ["idle", "charge", "attack", "victory"] as const;
export const BOSS_CLIPS = ["idle", "hit", "defeat"] as const;

export type HeroClip = (typeof HERO_CLIPS)[number];
export type BossClip = (typeof BOSS_CLIPS)[number];
export type ActorSide = "hero" | "boss";
export type ActorClip = HeroClip | BossClip;

const LOOPING_CLIPS = new Set<ActorClip>(["idle", "charge", "victory"]);
export const CHARGE_MS = 3200;

export function actorFrameSrc(side: ActorSide, clip: ActorClip, frame: number) {
  return `/assets/actors/${side}/${clip}/frame_${String(frame).padStart(2, "0")}.png`;
}

export function clipLoops(clip: ActorClip) {
  return LOOPING_CLIPS.has(clip);
}

export function clipsForSide(side: ActorSide): readonly ActorClip[] {
  return side === "hero" ? HERO_CLIPS : BOSS_CLIPS;
}
