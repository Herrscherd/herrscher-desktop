import { describe, expect, it } from "vitest";
import {
  initialActive,
  isNativeChoice,
  listboxKeyAction,
  moveActive,
  moveEnabledActive,
  stepActive,
} from "./listbox";

describe("stepActive", () => {
  it("has no active option in an empty list", () => {
    expect(stepActive(0, -1, 1)).toBe(-1);
    expect(stepActive(0, -1, -1)).toBe(-1);
  });

  it("moves down one option at a time", () => {
    expect(stepActive(4, 0, 1)).toBe(1);
    expect(stepActive(4, 2, 1)).toBe(3);
  });

  it("moves up one option at a time", () => {
    expect(stepActive(4, 3, -1)).toBe(2);
  });

  it("wraps from the last option to the first going down", () => {
    expect(stepActive(4, 3, 1)).toBe(0);
  });

  it("wraps from the first option to the last going up", () => {
    expect(stepActive(4, 0, -1)).toBe(3);
  });

  it("starts at the first option going down and at the last going up when none is active", () => {
    expect(stepActive(4, -1, 1)).toBe(0);
    expect(stepActive(4, -1, -1)).toBe(3);
  });

  it("keeps a lone option active in both directions", () => {
    expect(stepActive(1, 0, 1)).toBe(0);
    expect(stepActive(1, 0, -1)).toBe(0);
  });
});

describe("initialActive", () => {
  it("starts on the selected option", () => {
    expect(initialActive(5, 3)).toBe(3);
  });

  it("starts on the first option when nothing is selected", () => {
    expect(initialActive(5, -1)).toBe(0);
  });

  it("starts on the first option when the selection is out of range", () => {
    expect(initialActive(5, 7)).toBe(0);
  });

  it("has no active option in an empty list", () => {
    expect(initialActive(0, -1)).toBe(-1);
  });
});

describe("listboxKeyAction", () => {
  it("moves down on ArrowDown and up on ArrowUp", () => {
    expect(listboxKeyAction("ArrowDown")).toBe(1);
    expect(listboxKeyAction("ArrowUp")).toBe(-1);
  });

  it("jumps to the first option on Home and to the last on End", () => {
    expect(listboxKeyAction("Home")).toBe("first");
    expect(listboxKeyAction("End")).toBe("last");
  });

  it("chooses the active option on Enter", () => {
    expect(listboxKeyAction("Enter")).toBe("choose");
  });

  it("ignores every other key", () => {
    expect(listboxKeyAction("a")).toBeNull();
    expect(listboxKeyAction("Tab")).toBeNull();
  });
});

describe("isNativeChoice", () => {
  it("leaves Enter to a button, which its own click handles", () => {
    expect(isNativeChoice({ tagName: "BUTTON", inputType: "" })).toBe(true);
  });

  it("leaves Enter to a radio option, so choosing an effort does not close the picker", () => {
    expect(isNativeChoice({ tagName: "INPUT", inputType: "radio" })).toBe(true);
  });

  it("does not leave Enter to the search field or to a list option", () => {
    expect(isNativeChoice({ tagName: "INPUT", inputType: "text" })).toBe(false);
    expect(isNativeChoice({ tagName: "DIV", inputType: "" })).toBe(false);
  });
});

describe("moveActive", () => {
  it("moves one option at a time for arrow keys", () => {
    expect(moveActive(4, 1, 1)).toBe(2);
    expect(moveActive(4, 1, -1)).toBe(0);
  });

  it("jumps to the first option on first and to the last on last", () => {
    expect(moveActive(4, 2, "first")).toBe(0);
    expect(moveActive(4, 1, "last")).toBe(3);
  });

  it("has no active option when jumping in an empty list", () => {
    expect(moveActive(0, -1, "first")).toBe(-1);
    expect(moveActive(0, -1, "last")).toBe(-1);
  });
});

describe("moveEnabledActive", () => {
  it("skips disabled options going down and going up", () => {
    const enabled = [true, false, false, true];
    expect(moveEnabledActive(enabled, 0, 1)).toBe(3);
    expect(moveEnabledActive(enabled, 3, -1)).toBe(0);
  });

  it("wraps past disabled options at the ends of the list", () => {
    const enabled = [true, false, true, false];
    expect(moveEnabledActive(enabled, 2, 1)).toBe(0);
    expect(moveEnabledActive(enabled, 0, -1)).toBe(2);
  });

  it("starts on the first enabled option going down and on the last going up when none is active", () => {
    const enabled = [false, true, false, true];
    expect(moveEnabledActive(enabled, -1, 1)).toBe(1);
    expect(moveEnabledActive(enabled, -1, -1)).toBe(3);
  });

  it("jumps to the first and last enabled options", () => {
    const enabled = [false, true, true, false];
    expect(moveEnabledActive(enabled, 2, "first")).toBe(1);
    expect(moveEnabledActive(enabled, 1, "last")).toBe(2);
  });

  it("keeps the only enabled option active", () => {
    expect(moveEnabledActive([false, true, false], 1, 1)).toBe(1);
  });

  it("has no option to move to when every option is disabled or the list is empty", () => {
    expect(moveEnabledActive([false, false], 0, 1)).toBe(-1);
    expect(moveEnabledActive([], -1, "first")).toBe(-1);
    expect(moveEnabledActive([], -1, 1)).toBe(-1);
  });
});
