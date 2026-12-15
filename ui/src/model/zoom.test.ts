import { describe, expect, it } from "vitest";
import { defaultZoom, isZoomLevel, zoomActionOfPress, zoomAfter, zoomLevels } from "./zoom";

const press = (key: string, modifiers: { ctrl?: boolean; meta?: boolean; alt?: boolean } = {}) => ({
  key,
  ctrlKey: modifiers.ctrl ?? false,
  metaKey: modifiers.meta ?? false,
  altKey: modifiers.alt ?? false,
});

describe("zoom steps", () => {
  it("offers the steps of the interface zoom, from 50 to 200 percent", () => {
    expect(zoomLevels).toEqual([50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200]);
    expect(defaultZoom).toBe(100);
  });

  it("accepts only the offered steps", () => {
    expect(isZoomLevel(125)).toBe(true);
    expect(isZoomLevel(133)).toBe(false);
    expect(isZoomLevel("100")).toBe(false);
  });

  it("moves one step up or down and stops at both ends", () => {
    expect(zoomAfter(100, "in")).toBe(110);
    expect(zoomAfter(100, "out")).toBe(90);
    expect(zoomAfter(200, "in")).toBe(200);
    expect(zoomAfter(50, "out")).toBe(50);
  });

  it("returns to 100 percent on reset", () => {
    expect(zoomAfter(175, "reset")).toBe(100);
  });
});

describe("zoom shortcuts", () => {
  it("uses Control on Linux and Windows", () => {
    expect(zoomActionOfPress(press("=", { ctrl: true }), false)).toBe("in");
    expect(zoomActionOfPress(press("+", { ctrl: true }), false)).toBe("in");
    expect(zoomActionOfPress(press("-", { ctrl: true }), false)).toBe("out");
    expect(zoomActionOfPress(press("0", { ctrl: true }), false)).toBe("reset");
  });

  it("uses Command on macOS and ignores Control there", () => {
    expect(zoomActionOfPress(press("=", { meta: true }), true)).toBe("in");
    expect(zoomActionOfPress(press("0", { meta: true }), true)).toBe("reset");
    expect(zoomActionOfPress(press("=", { ctrl: true }), true)).toBeNull();
  });

  it("ignores the keys without the primary modifier or with Alt", () => {
    expect(zoomActionOfPress(press("="), false)).toBeNull();
    expect(zoomActionOfPress(press("=", { ctrl: true, alt: true }), false)).toBeNull();
    expect(zoomActionOfPress(press("a", { ctrl: true }), false)).toBeNull();
  });
});
