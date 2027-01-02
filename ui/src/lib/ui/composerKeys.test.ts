import { describe, expect, it } from "vitest";
import { composerKeyAction, type KeyPress } from "./composerKeys";

function press(key: string, options: Partial<Omit<KeyPress, "key">> = {}) {
  return {
    key,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    isComposing: false,
    keyCode: 13,
    ...options,
  };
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

  it("leaves the Enter that ends a composition in WebKitGTK to the input method", () => {
    expect(composerKeyAction(press("Enter", { keyCode: 229 }), false)).toBeNull();
    expect(composerKeyAction(press("Escape", { keyCode: 229 }), true)).toBeNull();
  });

  it("submits on Enter, but not on Shift+Enter or during a composition", () => {
    expect(composerKeyAction(press("Enter"), false)).toBe("submit");
    expect(composerKeyAction(press("Enter", { shiftKey: true }), false)).toBeNull();
    expect(composerKeyAction(press("Enter", { isComposing: true }), false)).toBeNull();
  });

  it("asks to send right away on Ctrl or Command Enter", () => {
    expect(composerKeyAction(press("Enter", { ctrlKey: true }), true)).toBe("submitNow");
    expect(composerKeyAction(press("Enter", { metaKey: true }), true)).toBe("submitNow");
    expect(composerKeyAction(press("Enter", { ctrlKey: true, shiftKey: true }), true)).toBeNull();
  });
});
