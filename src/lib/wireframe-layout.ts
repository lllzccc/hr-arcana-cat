export const WF_ART_W = 2560;
export const WF_ART_H = 1280;
export const WF_LAYOUT_STORAGE_KEY = "hr-arcana-layout-v1";

export type LayoutId =
  | "stage"
  | "hero"
  | "boss"
  | "tip"
  | "cast"
  | "dock"
  | "pocket"
  | "crystal"
  | "startArt"
  | "startEnter"
  | "settleArt"
  | "settleReport"
  | "settleBack"
  | "settleNext";

export const BATTLE_LAYOUT_IDS: LayoutId[] = ["stage", "hero", "boss", "tip", "cast", "dock", "pocket", "crystal"];
export const START_LAYOUT_IDS: LayoutId[] = ["startArt", "startEnter"];
export const SETTLE_LAYOUT_IDS: LayoutId[] = ["settleArt", "settleReport", "settleBack", "settleNext"];

export type LayoutRect = {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
};

export type WireframeLayout = Record<LayoutId, LayoutRect>;

export const LAYOUT_META: Record<LayoutId, { label: string; aspect: number }> = {
  stage: { label: "舞台", aspect: 1700 / 755 },
  hero: { label: "正义猫", aspect: 378 / 360 },
  boss: { label: "反派猫", aspect: 378 / 360 },
  tip: { label: "军师提示", aspect: 560 / 150 },
  cast: { label: "魔法指令", aspect: 1066 / 1407 },
  dock: { label: "卡牌区", aspect: 1556 / 320 },
  pocket: { label: "材料书", aspect: 1421 / 1006 },
  crystal: { label: "施法水晶", aspect: 1 },
  startArt: { label: "加载页画面", aspect: 1672 / 941 },
  startEnter: { label: "开始洞察", aspect: 1978 / 524 },
  settleArt: { label: "结算页画面", aspect: 1672 / 941 },
  settleReport: { label: "查看报告", aspect: 18 / 26 },
  settleBack: { label: "返回据点", aspect: 16.8 / 9.2 },
  settleNext: { label: "继续探索", aspect: 16.8 / 9.2 }
};

export const DEFAULT_WIREFRAME_LAYOUT: WireframeLayout = {
  stage: { x: 85, y: 210, w: 1700, h: 755, r: 0 },
  hero: { x: 150, y: 430, w: 430, h: 410, r: 0 },
  boss: { x: 1240, y: 430, w: 430, h: 410, r: 0 },
  tip: { x: 620, y: 236, w: 560, h: 150, r: 0 },
  cast: { x: 1880, y: 55, w: 648, h: 800, r: 0 },
  dock: { x: 126, y: 768, w: 1556, h: 452, r: 0 },
  pocket: { x: 1880, y: 948, w: 648, h: 256, r: 0 },
  crystal: { x: 214, y: 248, w: 280, h: 280, r: 0 },
  startArt: { x: 0, y: 0, w: 2560, h: 1280, r: 0 },
  startEnter: { x: 691, y: 1021, w: 1178, h: 223, r: 0 },
  settleArt: { x: 0, y: 0, w: 2560, h: 1280, r: 0 },
  settleReport: { x: 1536, y: 717, w: 461, h: 333, r: 0 },
  settleBack: { x: 819, y: 1057, w: 430, h: 118, r: 0 },
  settleNext: { x: 1306, y: 1057, w: 430, h: 118, r: 0 }
};

export function normalizeAngle(deg: number) {
  const wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  return Math.round(wrapped * 10) / 10;
}

export function clampRect(rect: LayoutRect, minSize = 72): LayoutRect {
  const w = Math.max(minSize, Math.round(rect.w));
  const h = Math.max(minSize, Math.round(rect.h));
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    w,
    h,
    r: normalizeAngle(rect.r ?? 0)
  };
}

export function layoutToCssVars(layout: WireframeLayout): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const id of Object.keys(layout) as LayoutId[]) {
    const rect = layout[id];
    vars[`--wf-${id}-x`] = String(rect.x);
    vars[`--wf-${id}-y`] = String(rect.y);
    vars[`--wf-${id}-w`] = String(rect.w);
    vars[`--wf-${id}-h`] = String(rect.h);
    vars[`--wf-${id}-r`] = String(rect.r ?? 0);
  }
  return vars;
}

export function formatLayoutText(layout: WireframeLayout, ids?: LayoutId[]): string {
  return (ids ?? (Object.keys(LAYOUT_META) as LayoutId[]))
    .map((id) => {
      const rect = layout[id];
      return `${LAYOUT_META[id].label} ${rect.x},${rect.y} ${rect.w}×${rect.h} 旋转${rect.r ?? 0}°`;
    })
    .join("\n");
}

export const LAYOUT_IDS = Object.keys(DEFAULT_WIREFRAME_LAYOUT) as LayoutId[];
const RECT_KEYS = ["x", "y", "w", "h", "r"] as const;

export class WireframeLayoutValidationError extends Error {
  status = 400;

  constructor(message = "布局数据不完整或格式不正确。") {
    super(message);
    this.name = "WireframeLayoutValidationError";
  }
}

export function resetLayoutIds(layout: WireframeLayout, ids: LayoutId[]): WireframeLayout {
  const next = { ...layout };
  for (const id of ids) next[id] = DEFAULT_WIREFRAME_LAYOUT[id];
  return next;
}

function isLayoutId(key: string): key is LayoutId {
  return key in DEFAULT_WIREFRAME_LAYOUT;
}

function parseRect(id: LayoutId, raw: unknown): LayoutRect {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new WireframeLayoutValidationError(`${LAYOUT_META[id].label} 的坐标必须是对象。`);
  }
  const rect = raw as Record<string, unknown>;
  const unknownKeys = Object.keys(rect).filter((key) => !(RECT_KEYS as readonly string[]).includes(key));
  if (unknownKeys.length > 0) {
    throw new WireframeLayoutValidationError(`${LAYOUT_META[id].label} 含有不支持的字段：${unknownKeys.join("、")}`);
  }
  for (const key of ["x", "y", "w", "h"] as const) {
    if (typeof rect[key] !== "number" || !Number.isFinite(rect[key])) {
      throw new WireframeLayoutValidationError(`${LAYOUT_META[id].label} 的 ${key} 必须是数字。`);
    }
  }
  const rotation = rect.r;
  if (rotation !== undefined && (typeof rotation !== "number" || !Number.isFinite(rotation))) {
    throw new WireframeLayoutValidationError(`${LAYOUT_META[id].label} 的旋转角度必须是数字。`);
  }
  return clampRect({
    x: rect.x as number,
    y: rect.y as number,
    w: rect.w as number,
    h: rect.h as number,
    r: typeof rotation === "number" ? rotation : 0
  });
}

export function parseWireframeLayoutMap(raw: unknown): WireframeLayout {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new WireframeLayoutValidationError("布局数据格式不正确，需要提供 JSON 对象。");
  }
  const body = raw as Record<string, unknown>;
  const unknownIds = Object.keys(body).filter((key) => !isLayoutId(key));
  if (unknownIds.length > 0) {
    throw new WireframeLayoutValidationError(`不支持的布局块：${unknownIds.join("、")}`);
  }
  const missingIds = LAYOUT_IDS.filter((id) => !(id in body));
  if (missingIds.length > 0) {
    throw new WireframeLayoutValidationError(
      `缺少布局块：${missingIds.map((id) => LAYOUT_META[id].label).join("、")}。`
    );
  }
  const next = { ...DEFAULT_WIREFRAME_LAYOUT };
  for (const id of LAYOUT_IDS) {
    next[id] = parseRect(id, body[id]);
  }
  return next;
}

export function parseWireframeLayoutInput(raw: unknown): WireframeLayout {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new WireframeLayoutValidationError("请求体格式不正确，需要提供 JSON 对象。");
  }
  const body = raw as Record<string, unknown>;
  const unknownKeys = Object.keys(body).filter((key) => key !== "layout");
  if (unknownKeys.length > 0) {
    throw new WireframeLayoutValidationError(`不支持的字段：${unknownKeys.join("、")}`);
  }
  if (!("layout" in body)) {
    throw new WireframeLayoutValidationError("缺少必填字段：layout。");
  }
  return parseWireframeLayoutMap(body.layout);
}

function mergePartialLayout(parsed: Partial<WireframeLayout>): WireframeLayout {
  const next = { ...DEFAULT_WIREFRAME_LAYOUT };
  for (const id of LAYOUT_IDS) {
    const rect = parsed[id];
    if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y) && Number.isFinite(rect.w) && Number.isFinite(rect.h)) {
      next[id] = clampRect({ ...rect, r: Number.isFinite(rect.r) ? rect.r : 0 });
    }
  }
  return next;
}

export function readBrowserWireframeLayout(): WireframeLayout | null {
  try {
    const raw = window.localStorage.getItem(WF_LAYOUT_STORAGE_KEY);
    if (!raw) return null;
    return mergePartialLayout(JSON.parse(raw) as Partial<WireframeLayout>);
  } catch {
    return null;
  }
}

export function clearBrowserWireframeLayout() {
  window.localStorage.removeItem(WF_LAYOUT_STORAGE_KEY);
}

export async function fetchProjectWireframeLayout(): Promise<{ layout: WireframeLayout; persisted: boolean }> {
  const response = await fetch("/api/game/layout");
  const payload = (await response.json()) as { layout?: unknown; persisted?: boolean; message?: string };
  if (!response.ok) {
    throw new Error(payload.message || "无法读取项目布局。");
  }
  return {
    layout: parseWireframeLayoutMap(payload.layout),
    persisted: Boolean(payload.persisted)
  };
}

export async function persistProjectWireframeLayout(layout: WireframeLayout): Promise<WireframeLayout> {
  const response = await fetch("/api/game/layout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ layout })
  });
  const payload = (await response.json()) as { layout?: unknown; message?: string };
  if (!response.ok) {
    throw new Error(payload.message || "无法保存项目布局。");
  }
  clearBrowserWireframeLayout();
  return parseWireframeLayoutMap(payload.layout);
}
