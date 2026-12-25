import { describe, expect, it } from "vitest";
import { aimsAtApproval, approvesByKey } from "./approvalShortcut";

const enter = {
  key: "Enter",
  repeat: false,
  isComposing: false,
  keyCode: 13,
  defaultPrevented: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
};

describe("aimsAtApproval", () => {
  const page = new EventTarget();
  const conversation = new EventTarget();

  it("takes the page while the conversation stands alone", () => {
    const place = { page, conversation, threadBeside: false };
    expect(aimsAtApproval(page, place)).toBe(true);
    expect(aimsAtApproval(conversation, place)).toBe(false);
  });

  it("asks for the focus in the conversation while a thread is open beside", () => {
    const place = { page, conversation, threadBeside: true };
    expect(aimsAtApproval(page, place)).toBe(false);
    expect(aimsAtApproval(new EventTarget(), place)).toBe(false);
    expect(aimsAtApproval(conversation, place)).toBe(true);
  });

  it("takes nothing while the conversation is not on screen", () => {
    expect(aimsAtApproval(null, { page, conversation: null, threadBeside: true })).toBe(false);
  });
});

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
    ["a press the input method keeps", { keyCode: 229 }],
    ["a press already handled", { defaultPrevented: true }],
    ["Alt", { altKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Meta", { metaKey: true }],
    ["Shift", { shiftKey: true }],
  ])("does not approve on %s", (_, change) => {
    expect(approvesByKey({ ...enter, ...change }, true)).toBe(false);
  });
});
