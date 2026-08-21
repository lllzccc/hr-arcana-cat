import fs from "node:fs";
import path from "node:path";
import { getConfigDir } from "./paths";
import {
  DEFAULT_WIREFRAME_LAYOUT,
  parseWireframeLayoutMap,
  type WireframeLayout
} from "@/lib/wireframe-layout";

const LAYOUT_FILE_NAME = "wireframe-layout.json";

function getLayoutFilePath() {
  return path.join(getConfigDir(), LAYOUT_FILE_NAME);
}

export function readPersistedWireframeLayout(): { layout: WireframeLayout; persisted: boolean } {
  try {
    const raw = fs.readFileSync(getLayoutFilePath(), "utf8");
    return { layout: parseWireframeLayoutMap(JSON.parse(raw)), persisted: true };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { layout: DEFAULT_WIREFRAME_LAYOUT, persisted: false };
    }
    throw error;
  }
}

export function savePersistedWireframeLayout(layout: WireframeLayout): WireframeLayout {
  fs.mkdirSync(getConfigDir(), { recursive: true });
  fs.writeFileSync(getLayoutFilePath(), `${JSON.stringify(layout, null, 2)}\n`, "utf8");
  return layout;
}
