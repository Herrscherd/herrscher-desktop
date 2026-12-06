import { describe, expect, it } from "vitest";
import { focusTrapTarget } from "./dialogFocus";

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
});
