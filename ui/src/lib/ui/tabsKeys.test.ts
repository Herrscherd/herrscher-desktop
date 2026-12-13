import { describe, expect, it } from "vitest";
import { keyedSelection, nextTabIndex, selectsOnKey, tabStopIndex } from "./tabsKeys";

describe("nextTabIndex", () => {
  it("moves to the next tab on ArrowRight", () => {
    expect(nextTabIndex(0, 3, "ArrowRight")).toBe(1);
  });

  it("moves to the previous tab on ArrowLeft", () => {
    expect(nextTabIndex(2, 3, "ArrowLeft")).toBe(1);
  });

  it("wraps from the last tab to the first and from the first to the last", () => {
    expect(nextTabIndex(2, 3, "ArrowRight")).toBe(0);
    expect(nextTabIndex(0, 3, "ArrowLeft")).toBe(2);
  });

  it("leaves every other key alone", () => {
    expect(nextTabIndex(1, 3, "Enter")).toBeNull();
    expect(nextTabIndex(1, 3, "ArrowDown")).toBeNull();
  });

  it("has no tab to move to when the list is empty", () => {
    expect(nextTabIndex(0, 0, "ArrowRight")).toBeNull();
  });
});

describe("tabStopIndex", () => {
  it("keeps the tab stop on the selected option", () => {
    expect(tabStopIndex(4, 2)).toBe(2);
  });

  it("falls back to the first option when none is selected", () => {
    expect(tabStopIndex(4, -1)).toBe(0);
    expect(tabStopIndex(4, 7)).toBe(0);
    expect(tabStopIndex(4, 4)).toBe(0);
  });
});

describe("selectsOnKey", () => {
  it("chooses the focused option on Enter when the segmented control opts in", () => {
    expect(selectsOnKey("Enter", true)).toBe(true);
  });

  it("leaves Enter alone when the caller does not pass the prop, as in the fleet selectors", () => {
    expect(selectsOnKey("Enter", undefined)).toBe(false);
  });

  it("does not run the Enter choice on an arrow key", () => {
    expect(selectsOnKey("ArrowRight", true)).toBe(false);
  });
});

describe("keyedSelection", () => {
  it("selects an option that is not chosen yet", () => {
    expect(keyedSelection("bas", "moyen")).toBe("moyen");
  });

  it("selects the first option when nothing is chosen", () => {
    expect(keyedSelection(undefined, "bas")).toBe("bas");
  });

  it("returns nothing for the option already chosen, so an arrow key never unselects it", () => {
    expect(keyedSelection("élevé", "élevé")).toBeUndefined();
    expect(keyedSelection("bas", "bas")).toBeUndefined();
  });
});
