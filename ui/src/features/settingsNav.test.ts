import { describe, expect, it, vi } from "vitest";
import { afterEscape, focusNav, navFocusTarget, reconcileNav, toggledNavOpen } from "./settingsNav";

function probe() {
  return { focus: vi.fn() };
}

describe("navFocusTarget", () => {
  it("targets the active item of the wide nav and the toggle of the stacked one", () => {
    expect(navFocusTarget(false)).toBe("activeItem");
    expect(navFocusTarget(true)).toBe("toggle");
  });
});

describe("focusNav", () => {
  it("focuses the element named by the target and leaves the other one alone", () => {
    const toggle = probe();
    const activeItem = probe();
    focusNav("activeItem", { toggle, activeItem });
    expect(activeItem.focus).toHaveBeenCalledOnce();
    expect(toggle.focus).not.toHaveBeenCalled();
  });

  it("does nothing when the named element is not rendered", () => {
    const toggle = probe();
    expect(() => focusNav("activeItem", { toggle, activeItem: undefined })).not.toThrow();
    expect(toggle.focus).not.toHaveBeenCalled();
  });
});

describe("opening settings", () => {
  it("lands on the active item of the wide navigation", () => {
    const toggle = probe();
    const activeItem = probe();
    focusNav(navFocusTarget(false), { toggle, activeItem });
    expect(activeItem.focus).toHaveBeenCalledOnce();
    expect(toggle.focus).not.toHaveBeenCalled();
  });

  it("lands on the toggle of the stacked navigation", () => {
    const toggle = probe();
    const activeItem = probe();
    focusNav(navFocusTarget(true), { toggle, activeItem });
    expect(toggle.focus).toHaveBeenCalledOnce();
    expect(activeItem.focus).not.toHaveBeenCalled();
  });
});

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
