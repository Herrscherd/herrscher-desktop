import { describe, expect, it } from "vitest";
import { initialActive, listboxKeyAction, stepActive } from "./listbox";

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

  it("chooses the active option on Enter", () => {
    expect(listboxKeyAction("Enter")).toBe("choose");
  });

  it("ignores every other key", () => {
    expect(listboxKeyAction("a")).toBeNull();
    expect(listboxKeyAction("Tab")).toBeNull();
  });
});
