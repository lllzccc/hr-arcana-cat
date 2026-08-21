import type { ActorClip, ActorSide } from "./actor-clips";

/** Translate each frame as a fraction of the 378x360 canvas so the torso
 *  stays on that side's idle rest pose instead of sliding left/right. */
const SHIFT: Record<ActorSide, Record<string, Array<{ x: number; y: number }>>> = {
  hero: {
    idle: [{ x: -0.1043, y: -0.0066 }, { x: -0.0396, y: -0.0011 }, { x: 0.0301, y: 0.0021 }, { x: 0.1019, y: -0.0009 }, { x: -0.1196, y: 0.0009 }, { x: -0.0301, y: -0.0019 }, { x: 0.0682, y: 0.0015 }, { x: 0.0756, y: 0.0023 }],
    charge: [{ x: 0.0424, y: -0.0120 }, { x: 0.1604, y: -0.0024 }, { x: 0.1236, y: -0.0023 }, { x: 0.1986, y: 0.0054 }, { x: 0.1181, y: 0.0083 }, { x: 0.1479, y: 0.0132 }, { x: 0.1548, y: -0.0110 }, { x: 0.1910, y: -0.0143 }],
    attack: [{ x: 0.1112, y: -0.0195 }, { x: 0.1705, y: -0.0334 }, { x: 0.1337, y: -0.0212 }, { x: 0.1664, y: -0.0161 }, { x: 0.1787, y: -0.0263 }, { x: 0.2031, y: -0.0322 }, { x: 0.2497, y: -0.0174 }, { x: 0.0168, y: -0.0044 }],
    victory: [{ x: -0.0799, y: -0.0013 }, { x: 0.0010, y: -0.0008 }, { x: 0.0616, y: -0.0051 }, { x: 0.1488, y: -0.0008 }, { x: -0.0353, y: -0.0062 }, { x: 0.0361, y: -0.0179 }, { x: 0.1130, y: -0.0163 }, { x: 0.1716, y: -0.0124 }],
  },
  boss: {
    idle: [{ x: -0.0585, y: 0.0013 }, { x: -0.0032, y: 0.0003 }, { x: 0.0243, y: 0.0022 }, { x: 0.0078, y: -0.0003 }, { x: -0.0614, y: -0.0021 }, { x: -0.0020, y: 0.0012 }, { x: 0.0215, y: -0.0019 }, { x: 0.0020, y: -0.0009 }],
    hit: [{ x: -0.1111, y: -0.0074 }, { x: 0.0217, y: -0.0152 }, { x: -0.0433, y: -0.0139 }, { x: 0.0099, y: -0.0157 }, { x: -0.0607, y: -0.0309 }, { x: 0.0084, y: -0.0416 }, { x: 0.0576, y: -0.0246 }, { x: -0.0048, y: -0.0022 }],
    defeat: [{ x: -0.1088, y: -0.0101 }, { x: 0.0013, y: -0.0199 }, { x: 0.1049, y: -0.0211 }, { x: 0.1510, y: -0.0625 }, { x: -0.0223, y: -0.0395 }, { x: 0.0437, y: -0.0518 }, { x: 0.0439, y: -0.0947 }, { x: 0.0833, y: -0.1002 }],
  },
};

export function actorFrameShift(side: ActorSide, clip: ActorClip, frame: number) {
  const frames = SHIFT[side][clip];
  if (!frames?.length) return { x: 0, y: 0 };
  return frames[Math.max(0, Math.min(frame, frames.length) - 1)] ?? { x: 0, y: 0 };
}
