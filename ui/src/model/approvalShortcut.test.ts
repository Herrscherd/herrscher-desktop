import { describe, expect, it } from "vitest";
import { approvesByKey } from "./approvalShortcut";

const enter = {
  key: "Enter",
  repeat: false,
  isComposing: false,
  defaultPrevented: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
};

describe("approvesByKey", () => {
  it("approves on Enter while nothing has the focus", () => {
    expect(approvesByKey(enter, true)).toBe(true);
  });

  it("leaves Enter to the field or button that has the focus", () => {
    expect(approvesByKey(enter, false)).toBe(false);
  });

  it.each([
    ["another key", { key: " " }],
    ["a key held down", { repeat: true }],
    ["a text being composed", { isComposing: true }],
    ["a press already handled", { defaultPrevented: true }],
    ["Alt", { altKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Meta", { metaKey: true }],
    ["Shift", { shiftKey: true }],
  ])("does not approve on %s", (_, change) => {
    expect(approvesByKey({ ...enter, ...change }, true)).toBe(false);
  });
});
