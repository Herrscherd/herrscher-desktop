import { describe, expect, it } from "vitest";
import {
  type EditableTarget,
  isTextEntry,
  type KeyboardPress,
  listboxPressOf,
} from "./listboxPress";

function element(tagName: string, isContentEditable = false): EditableTarget {
  return { tagName, isContentEditable };
}

function keyboardPress(overrides: Partial<KeyboardPress> = {}): KeyboardPress {
  return {
    key: "j",
    isComposing: false,
    keyCode: 0,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    target: element("DIV"),
    ...overrides,
  };
}

describe("isTextEntry", () => {
  it("is true on input, textarea and select fields", () => {
    expect(isTextEntry(element("INPUT"))).toBe(true);
    expect(isTextEntry(element("TEXTAREA"))).toBe(true);
    expect(isTextEntry(element("SELECT"))).toBe(true);
  });

  it("is true on a contenteditable element", () => {
    expect(isTextEntry(element("DIV", true))).toBe(true);
  });

  it("is false on a button, a plain element and a target without a tag", () => {
    expect(isTextEntry(element("BUTTON"))).toBe(false);
    expect(isTextEntry(element("DIV"))).toBe(false);
    expect(isTextEntry(new EventTarget())).toBe(false);
  });

  it("is false without a target", () => {
    expect(isTextEntry(null)).toBe(false);
  });
});

describe("listboxPressOf", () => {
  it("copies the key and the composition state", () => {
    expect(listboxPressOf(keyboardPress({ key: "ArrowDown", isComposing: true }))).toEqual({
      key: "ArrowDown",
      isComposing: true,
      inField: false,
      modified: false,
      launch: false,
    });
  });

  it("counts a press the input method keeps as a composition", () => {
    expect(listboxPressOf(keyboardPress({ keyCode: 229 })).isComposing).toBe(true);
  });

  it("marks Ctrl+Enter and Meta+Enter as the launch key", () => {
    expect(listboxPressOf(keyboardPress({ key: "Enter", ctrlKey: true })).launch).toBe(true);
    expect(listboxPressOf(keyboardPress({ key: "Enter", metaKey: true })).launch).toBe(true);
  });

  it("keeps Ctrl+Alt+Enter as the launch key, as the new session does", () => {
    expect(
      listboxPressOf(keyboardPress({ key: "Enter", ctrlKey: true, altKey: true })).launch,
    ).toBe(true);
  });

  it("does not mark a plain Enter or a composing Ctrl+Enter as the launch key", () => {
    expect(listboxPressOf(keyboardPress({ key: "Enter" })).launch).toBe(false);
    expect(
      listboxPressOf(keyboardPress({ key: "Enter", ctrlKey: true, isComposing: true })).launch,
    ).toBe(false);
  });

  it("marks the press as in a field when the target is a text entry", () => {
    expect(listboxPressOf(keyboardPress({ target: element("INPUT") })).inField).toBe(true);
    expect(listboxPressOf(keyboardPress({ target: element("DIV", true) })).inField).toBe(true);
  });

  it("leaves the press outside a field when the target is not a text entry", () => {
    expect(listboxPressOf(keyboardPress({ target: element("BUTTON") })).inField).toBe(false);
    expect(listboxPressOf(keyboardPress({ target: null })).inField).toBe(false);
  });

  it("marks the press as modified with Alt", () => {
    expect(listboxPressOf(keyboardPress({ altKey: true })).modified).toBe(true);
  });

  it("marks the press as modified with Ctrl", () => {
    expect(listboxPressOf(keyboardPress({ ctrlKey: true })).modified).toBe(true);
  });

  it("marks the press as modified with Meta", () => {
    expect(listboxPressOf(keyboardPress({ metaKey: true })).modified).toBe(true);
  });

  it("leaves the press unmodified without any modifier", () => {
    expect(listboxPressOf(keyboardPress()).modified).toBe(false);
  });
});
