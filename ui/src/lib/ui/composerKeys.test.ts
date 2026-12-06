import { describe, expect, it } from "vitest";
import { composerKeyAction } from "./composerKeys";

function press(key: string, options: { shiftKey?: boolean; isComposing?: boolean } = {}) {
  return { key, shiftKey: options.shiftKey ?? false, isComposing: options.isComposing ?? false };
}

describe("composerKeyAction", () => {
  it("interrupts a running turn on Escape", () => {
    expect(composerKeyAction(press("Escape"), true)).toBe("stop");
  });

  it("leaves Escape alone when no turn runs", () => {
    expect(composerKeyAction(press("Escape"), false)).toBeNull();
  });

  it("leaves Escape to the input method while a composition is open", () => {
    expect(composerKeyAction(press("Escape", { isComposing: true }), true)).toBeNull();
  });

  it("submits on Enter, but not on Shift+Enter or during a composition", () => {
    expect(composerKeyAction(press("Enter"), false)).toBe("submit");
    expect(composerKeyAction(press("Enter", { shiftKey: true }), false)).toBeNull();
    expect(composerKeyAction(press("Enter", { isComposing: true }), false)).toBeNull();
  });
});
