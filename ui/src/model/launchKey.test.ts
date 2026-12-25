import { describe, expect, it } from "vitest";
import { isLaunchKey } from "./launchKey";

describe("isLaunchKey", () => {
  const press = { key: "Enter", ctrlKey: false, metaKey: false, isComposing: false, keyCode: 13 };

  it("launches on Ctrl+Enter and Meta+Enter whatever the platform", () => {
    expect(isLaunchKey({ ...press, ctrlKey: true })).toBe(true);
    expect(isLaunchKey({ ...press, metaKey: true })).toBe(true);
  });

  it("does not launch on a plain Enter, another key, or during IME composition", () => {
    expect(isLaunchKey(press)).toBe(false);
    expect(isLaunchKey({ ...press, key: "a", ctrlKey: true })).toBe(false);
    expect(isLaunchKey({ ...press, ctrlKey: true, isComposing: true })).toBe(false);
    expect(isLaunchKey({ ...press, ctrlKey: true, keyCode: 229 })).toBe(false);
  });
});
