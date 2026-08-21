"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import {
  LAYOUT_META,
  WF_ART_H,
  WF_ART_W,
  clampRect,
  formatLayoutText,
  type LayoutId,
  type LayoutRect,
  type WireframeLayout
} from "@/lib/wireframe-layout";

const HANDLES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const;
type Handle = (typeof HANDLES)[number];

type Props = {
  boardRef: RefObject<HTMLDivElement | null>;
  layout: WireframeLayout;
  enabled: boolean;
  lockAspect: boolean;
  ids?: LayoutId[];
  defaultSelected?: LayoutId;
  onChange: (layout: WireframeLayout | ((prev: WireframeLayout) => WireframeLayout)) => void;
  onToggle: (enabled: boolean) => void;
  onLockAspect: (locked: boolean) => void;
  onReset: () => void;
};

function toArt(board: DOMRect, clientX: number, clientY: number) {
  return {
    x: ((clientX - board.left) / board.width) * WF_ART_W,
    y: ((clientY - board.top) / board.height) * WF_ART_H
  };
}

function worldToLocal(dx: number, dy: number, deg: number) {
  const rad = (-deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

function pointerAngle(center: { x: number; y: number }, point: { x: number; y: number }) {
  return (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI;
}

function resizeRect(start: LayoutRect, handle: Handle, dx: number, dy: number, aspect: number | null): LayoutRect {
  let { x, y, w, h } = start;
  if (handle.includes("e")) w = start.w + dx;
  if (handle.includes("s")) h = start.h + dy;
  if (handle.includes("w")) {
    w = start.w - dx;
    x = start.x + dx;
  }
  if (handle.includes("n")) {
    h = start.h - dy;
    y = start.y + dy;
  }
  if (aspect) {
    if (handle === "e" || handle === "w") h = w / aspect;
    else if (handle === "n" || handle === "s") w = h * aspect;
    else {
      const nextW = Math.max(w, 72);
      const nextH = nextW / aspect;
      if (handle.includes("n")) y = start.y + start.h - nextH;
      if (handle.includes("w")) x = start.x + start.w - nextW;
      w = nextW;
      h = nextH;
    }
  }
  return clampRect({ x, y, w, h, r: start.r });
}

export function WireframeLayoutEditor({
  boardRef,
  layout,
  enabled,
  lockAspect,
  ids: scopedIds,
  defaultSelected,
  onChange,
  onToggle,
  onLockAspect,
  onReset
}: Props) {
  const ids = scopedIds ?? (Object.keys(LAYOUT_META) as LayoutId[]);
  const [selected, setSelected] = useState<LayoutId>(defaultSelected ?? ids[0] ?? "dock");

  useEffect(() => {
    if (!ids.includes(selected)) setSelected(defaultSelected && ids.includes(defaultSelected) ? defaultSelected : ids[0]);
  }, [defaultSelected, ids, selected]);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const dragRef = useRef<{
    id: LayoutId;
    handle: Handle | "move" | "rotate";
    start: LayoutRect;
    origin: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const board = boardRef.current?.getBoundingClientRect();
      if (!drag || !board) return;
      const now = toArt(board, event.clientX, event.clientY);
      const dx = now.x - drag.origin.x;
      const dy = now.y - drag.origin.y;
      if (drag.handle === "rotate") {
        const center = { x: drag.start.x + drag.start.w / 2, y: drag.start.y + drag.start.h / 2 };
        let nextR = drag.start.r + pointerAngle(center, now) - pointerAngle(center, drag.origin);
        if (event.shiftKey) nextR = Math.round(nextR / 15) * 15;
        onChange((current) => ({ ...current, [drag.id]: clampRect({ ...drag.start, r: nextR }) }));
        return;
      }
      const local = worldToLocal(dx, dy, drag.start.r);
      const aspect = lockAspect || event.shiftKey ? LAYOUT_META[drag.id].aspect : null;
      const next =
        drag.handle === "move"
          ? clampRect({ ...drag.start, x: drag.start.x + dx, y: drag.start.y + dy })
          : resizeRect(drag.start, drag.handle, local.x, local.y, aspect);
      onChange((current) => ({ ...current, [drag.id]: next }));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [boardRef, lockAspect, onChange]);

  useEffect(() => {
    const el = boardRef.current;
    if (!el || !enabled) return;
    const onMove = (event: MouseEvent) => {
      const box = el.getBoundingClientRect();
      setCursor({
        x: Math.max(0, Math.min(WF_ART_W, Math.round(toArt(box, event.clientX, event.clientY).x))),
        y: Math.max(0, Math.min(WF_ART_H, Math.round(toArt(box, event.clientX, event.clientY).y)))
      });
    };
    const onLeave = () => setCursor(null);
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [boardRef, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const step = event.shiftKey ? 10 : 1;
      const rect = layout[selected];
      let next = rect;
      if (event.key === "ArrowLeft") next = { ...rect, x: rect.x - step };
      if (event.key === "ArrowRight") next = { ...rect, x: rect.x + step };
      if (event.key === "ArrowUp") next = { ...rect, y: rect.y - step };
      if (event.key === "ArrowDown") next = { ...rect, y: rect.y + step };
      if (event.key === "q" || event.key === "Q" || event.key === "[") next = { ...rect, r: rect.r - (event.shiftKey ? 15 : 1) };
      if (event.key === "e" || event.key === "E" || event.key === "]") next = { ...rect, r: rect.r + (event.shiftKey ? 15 : 1) };
      if (next === rect) return;
      event.preventDefault();
      onChange({ ...layout, [selected]: clampRect(next) });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, layout, onChange, selected]);

  function beginDrag(id: LayoutId, handle: Handle | "move" | "rotate", event: ReactPointerEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    setSelected(id);
    dragRef.current = {
      id,
      handle,
      start: layout[id],
      origin: toArt(board, event.clientX, event.clientY)
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  async function copyLayout() {
    const text = formatLayoutText(layout, ids);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  const xTicks = Array.from({ length: WF_ART_W / 256 + 1 }, (_, i) => i * 256);
  const yTicks = Array.from({ length: WF_ART_H / 256 + 1 }, (_, i) => i * 256);

  return (
    <div className="wf-editor">
      {enabled ? (
        <>
          <div className="wf-guide-grid" />
          {xTicks.map((x) => (
            <span key={`x-${x}`} className={`wf-guide-tick x${x === WF_ART_W ? " end" : ""}`} style={{ left: `${(x / WF_ART_W) * 100}%` }}>
              {x}
            </span>
          ))}
          {yTicks.filter((y) => y !== 0).map((y) => (
            <span key={`y-${y}`} className={`wf-guide-tick y${y === WF_ART_H ? " end" : ""}`} style={{ top: `${(y / WF_ART_H) * 100}%` }}>
              {y}
            </span>
          ))}
          {cursor ? (
            <>
              <i className="wf-guide-hair v" style={{ left: `${(cursor.x / WF_ART_W) * 100}%` }} />
              <i className="wf-guide-hair h" style={{ top: `${(cursor.y / WF_ART_H) * 100}%` }} />
              <div className="wf-guide-readout" style={{ left: `${(cursor.x / WF_ART_W) * 100}%`, top: `${(cursor.y / WF_ART_H) * 100}%` }}>
                {cursor.x}, {cursor.y}
              </div>
            </>
          ) : null}
          {ids.map((id) => {
            const rect = layout[id];
            const on = selected === id;
            return (
              <div
                key={id}
                className={`wf-edit-box ${on ? "is-selected" : ""}`}
                style={{
                  left: `${(rect.x / WF_ART_W) * 100}%`,
                  top: `${(rect.y / WF_ART_H) * 100}%`,
                  width: `${(rect.w / WF_ART_W) * 100}%`,
                  height: `${(rect.h / WF_ART_H) * 100}%`,
                  transform: `rotate(${rect.r}deg)`
                }}
                onPointerDown={(event) => beginDrag(id, "move", event)}
              >
                <span>
                  {LAYOUT_META[id].label} {rect.x},{rect.y} {rect.w}×{rect.h} · {rect.r}°
                </span>
                <i
                  className="wf-edit-handle rotate"
                  onPointerDown={(event) => beginDrag(id, "rotate", event)}
                />
                {HANDLES.map((handle) => (
                  <i
                    key={handle}
                    className={`wf-edit-handle ${handle}`}
                    onPointerDown={(event) => beginDrag(id, handle, event)}
                  />
                ))}
              </div>
            );
          })}
        </>
      ) : null}

      <aside className="wf-editor-panel" onPointerDown={(event) => event.stopPropagation()}>
        <label className="wf-editor-switch">
          <input type="checkbox" checked={enabled} onChange={(event) => onToggle(event.target.checked)} />
          布局编辑
        </label>
        <label className="wf-editor-switch">
          <input type="checkbox" checked={lockAspect} onChange={(event) => onLockAspect(event.target.checked)} disabled={!enabled} />
          锁定比例
        </label>
        <button type="button" className="wf-btn" disabled={!enabled} onClick={onReset}>
          重置
        </button>
        <button type="button" className="wf-btn" disabled={!enabled} onClick={() => void copyLayout()}>
          {copied ? "已复制" : "复制坐标"}
        </button>
        <label className="wf-editor-rotate">
          旋转
          <input
            type="number"
            step={1}
            value={layout[selected].r}
            disabled={!enabled}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (!Number.isFinite(value)) return;
              onChange({ ...layout, [selected]: clampRect({ ...layout[selected], r: value }) });
            }}
          />
          °
        </label>
        <button
          type="button"
          className="wf-btn"
          disabled={!enabled || layout[selected].r === 0}
          onClick={() => onChange({ ...layout, [selected]: clampRect({ ...layout[selected], r: 0 }) })}
        >
          角度归零
        </button>
        <p>
          {enabled
            ? "拖色块移动，拖角缩放，拖圆点旋转。Q / E 或 [ / ] 调角度，Shift 步进 15°。"
            : "打开后可自己摆放各元素块。"}
        </p>
      </aside>
    </div>
  );
}
