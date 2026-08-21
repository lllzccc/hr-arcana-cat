import { describe, expect, it } from "vitest";
import {
  DEFAULT_WIREFRAME_LAYOUT,
  WireframeLayoutValidationError,
  parseWireframeLayoutInput
} from "@/lib/wireframe-layout";

describe("parseWireframeLayoutInput", () => {
  it("accepts a complete layout object", () => {
    const layout = parseWireframeLayoutInput({ layout: DEFAULT_WIREFRAME_LAYOUT });
    expect(layout.dock).toEqual(DEFAULT_WIREFRAME_LAYOUT.dock);
    expect(layout.startEnter).toEqual(DEFAULT_WIREFRAME_LAYOUT.startEnter);
  });

  it("rejects malformed JSON object shapes", () => {
    expect(() => parseWireframeLayoutInput("{not-json")).toThrow(WireframeLayoutValidationError);
    expect(() => parseWireframeLayoutInput(["array"])).toThrow(/JSON 对象/);
    expect(() => parseWireframeLayoutInput({ extra: true })).toThrow(/不支持的字段/);
    expect(() => parseWireframeLayoutInput({})).toThrow(/缺少必填字段：layout/);
  });

  it("rejects an unknown layout block", () => {
    expect(() =>
      parseWireframeLayoutInput({
        layout: { ...DEFAULT_WIREFRAME_LAYOUT, extraBlock: { x: 1, y: 1, w: 80, h: 80, r: 0 } }
      })
    ).toThrow(/不支持的布局块/);
  });

  it("rejects a missing layout block", () => {
    const { dock: _dock, ...rest } = DEFAULT_WIREFRAME_LAYOUT;
    expect(() => parseWireframeLayoutInput({ layout: rest })).toThrow(/缺少布局块/);
  });
});
