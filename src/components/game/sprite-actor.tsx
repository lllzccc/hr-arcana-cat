"use client";

import { useEffect, useState } from "react";
import {
  ACTOR_FPS,
  ACTOR_FRAME_COUNT,
  actorFrameSrc,
  clipLoops,
  clipsForSide,
  type ActorClip,
  type ActorSide
} from "@/lib/actor-clips";
import { actorFrameShift } from "@/lib/actor-stabilize";

type Props = {
  side: ActorSide;
  clip: ActorClip;
  alt: string;
};

export function SpriteActor({ side, clip, alt }: Props) {
  const [frame, setFrame] = useState(1);
  const shift = actorFrameShift(side, clip, frame);

  useEffect(() => {
    for (const nextClip of clipsForSide(side)) {
      for (let index = 1; index <= ACTOR_FRAME_COUNT; index += 1) {
        const image = new window.Image();
        image.src = actorFrameSrc(side, nextClip, index);
      }
    }
  }, [side]);

  useEffect(() => {
    setFrame(1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const looping = clipLoops(clip);
    const timer = window.setInterval(() => {
      setFrame((current) => {
        if (current >= ACTOR_FRAME_COUNT) return looping ? 1 : ACTOR_FRAME_COUNT;
        return current + 1;
      });
    }, 1000 / ACTOR_FPS);
    return () => window.clearInterval(timer);
  }, [clip]);

  return (
    <img
      className="wf-sprite-img"
      src={actorFrameSrc(side, clip, frame)}
      alt={alt}
      draggable={false}
      style={{
        transform: `translate3d(${shift.x * 100}%, ${shift.y * 100}%, 0)`
      }}
    />
  );
}