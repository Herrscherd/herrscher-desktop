import { describe, expect, it } from "vitest";
import { afterEscape, navFocusTarget, reconcileNav, toggledNavOpen } from "./settingsNav";

describe("toggledNavOpen", () => {
  it("opens a closed list and closes an open one", () => {
    expect(toggledNavOpen(false)).toBe(true);
    expect(toggledNavOpen(true)).toBe(false);
  });
});

describe("afterEscape", () => {
  it("closes the open list and stays in settings", () => {
    expect(afterEscape(true)).toEqual({ leaveSettings: false, navOpen: false });
  });

  it("leaves settings when the list is already closed", () => {
    expect(afterEscape(false)).toEqual({ leaveSettings: true, navOpen: false });
  });
});

describe("navFocusTarget", () => {
  it("lands on the section toggle when stacked and on the active sidebar item when wide", () => {
    expect(navFocusTarget(true)).toBe("toggle");
    expect(navFocusTarget(false)).toBe("activeItem");
  });
});

describe("reconcileNav", () => {
  const stacked = { open: false, stacked: true };
  const wide = { open: false, stacked: false };

  it("closes the list when the layout crosses the threshold in either direction", () => {
    expect(
      reconcileNav({ open: true, stacked: true }, { open: true, stacked: false }, false).open,
    ).toBe(false);
    expect(
      reconcileNav({ open: true, stacked: false }, { open: true, stacked: true }, false).open,
    ).toBe(false);
  });

  it("keeps the list open while the layout stays stacked", () => {
    expect(
      reconcileNav({ open: true, stacked: true }, { open: true, stacked: true }, false).open,
    ).toBe(true);
  });

  it("moves focus to the section toggle when the list closes and focus was lost", () => {
    expect(
      reconcileNav({ open: true, stacked: true }, { open: false, stacked: true }, true).focus,
    ).toBe("toggle");
  });

  it("keeps focus where it is when it was not lost", () => {
    expect(
      reconcileNav({ open: true, stacked: true }, { open: false, stacked: true }, false).focus,
    ).toBeNull();
  });

  it("moves focus to a logical element when crossing to wide, never leaving it on the body", () => {
    expect(reconcileNav({ open: false, stacked: true }, wide, true).focus).toBe("activeItem");
    expect(reconcileNav({ open: false, stacked: true }, wide, false).focus).toBeNull();
  });

  it("moves focus to the toggle when crossing to stacked from a lost focus", () => {
    expect(reconcileNav({ open: false, stacked: false }, stacked, true).focus).toBe("toggle");
  });

  it("does nothing when nothing changed", () => {
    expect(reconcileNav(wide, wide, true)).toEqual({ open: false, focus: null });
  });
});
