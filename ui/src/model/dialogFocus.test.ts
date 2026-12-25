import { describe, expect, it } from "vitest";
import { dismissesOnKey, focusTrapTarget, isTabStop, keepsFocusOnPress } from "./dialogFocus";

describe("focusTrapTarget", () => {
  it("has nothing to move to in an empty dialog", () => {
    expect(focusTrapTarget(0, -1, false)).toBeNull();
    expect(focusTrapTarget(0, -1, true)).toBeNull();
  });

  it("brings focus from outside the dialog to its first target on Tab", () => {
    expect(focusTrapTarget(4, -1, false)).toBe(0);
  });

  it("brings focus from outside the dialog to its last target on Shift+Tab", () => {
    expect(focusTrapTarget(4, -1, true)).toBe(3);
  });

  it("wraps from the last target to the first on Tab", () => {
    expect(focusTrapTarget(4, 3, false)).toBe(0);
  });

  it("wraps from the first target to the last on Shift+Tab", () => {
    expect(focusTrapTarget(4, 0, true)).toBe(3);
  });

  it("leaves Tab between inner targets to the browser", () => {
    expect(focusTrapTarget(4, 1, false)).toBeNull();
    expect(focusTrapTarget(4, 2, true)).toBeNull();
  });

  it("keeps a lone target focused in both directions", () => {
    expect(focusTrapTarget(1, 0, false)).toBe(0);
    expect(focusTrapTarget(1, 0, true)).toBe(0);
  });

  it("pulls focus back to the search input when it is the only target", () => {
    expect(focusTrapTarget(1, -1, false)).toBe(0);
  });
});

describe("dismissesOnKey", () => {
  it("closes on Escape", () => {
    expect(dismissesOnKey({ key: "Escape", isComposing: false, keyCode: 0 })).toBe(true);
  });

  it("ignores Escape while an IME composition is open", () => {
    expect(dismissesOnKey({ key: "Escape", isComposing: true, keyCode: 0 })).toBe(false);
    expect(dismissesOnKey({ key: "Escape", isComposing: false, keyCode: 229 })).toBe(false);
  });

  it("ignores every other key", () => {
    expect(dismissesOnKey({ key: "Enter", isComposing: false, keyCode: 0 })).toBe(false);
    expect(dismissesOnKey({ key: "Tab", isComposing: false, keyCode: 0 })).toBe(false);
  });
});

describe("keepsFocusOnPress", () => {
  it("keeps focus where it is when the press lands on plain panel space", () => {
    expect(keepsFocusOnPress(false)).toBe(true);
  });

  it("lets a press on a control move focus to that control", () => {
    expect(keepsFocusOnPress(true)).toBe(false);
  });
});

describe("isTabStop", () => {
  it("stops on an enabled control", () => {
    expect(isTabStop({ tag: "button", disabled: false, tabindex: null })).toBe(true);
  });

  it("skips a native control taken out of the tab order", () => {
    expect(isTabStop({ tag: "button", disabled: false, tabindex: "-1" })).toBe(false);
  });

  it("skips a disabled control", () => {
    expect(isTabStop({ tag: "input", disabled: true, tabindex: null })).toBe(false);
  });

  it("skips a disabled control even when it carries a positive tabindex", () => {
    expect(isTabStop({ tag: "button", disabled: true, tabindex: "0" })).toBe(false);
  });

  it("stops on another element only when it opts in with a tabindex", () => {
    expect(isTabStop({ tag: "div", disabled: false, tabindex: "0" })).toBe(true);
    expect(isTabStop({ tag: "div", disabled: false, tabindex: "-1" })).toBe(false);
    expect(isTabStop({ tag: "div", disabled: false, tabindex: null })).toBe(false);
  });
});
