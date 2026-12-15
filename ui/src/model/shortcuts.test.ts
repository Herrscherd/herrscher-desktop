import { describe, expect, it } from "vitest";
import {
  canonicalShortcut,
  effectiveShortcut,
  isShortcut,
  shortcutConflicts,
  shortcutOfPress,
  targetForPress,
} from "./shortcuts";

const noKeys = { ctrlKey: false, metaKey: false, altKey: false, shiftKey: false };

describe("canonicalShortcut", () => {
  it("orders modifiers and uppercases letters", () => {
    expect(canonicalShortcut("shift+ctrl+k")).toBe("Control+Shift+K");
    expect(canonicalShortcut("Cmd+.")).toBe("Meta+.");
  });

  it("refuses a shortcut without a base modifier, or an unknown key", () => {
    expect(canonicalShortcut("K")).toBeNull();
    expect(canonicalShortcut("Shift+K")).toBeNull();
    expect(canonicalShortcut("Control+Enter")).toBeNull();
    expect(canonicalShortcut("Control+Control+K")).toBeNull();
  });

  it("accepts only the canonical form when storing", () => {
    expect(isShortcut("Control+Shift+K")).toBe(true);
    expect(isShortcut("shift+ctrl+k")).toBe(false);
  });

  it("refuses Shift with a key the press reads as = or -, since the press drops Shift", () => {
    expect(canonicalShortcut("Control+Shift+=")).toBeNull();
    expect(canonicalShortcut("Control+Shift+-")).toBeNull();
    expect(canonicalShortcut("Control+Shift+_")).toBeNull();
    expect(isShortcut("Control+Shift+=")).toBe(false);
    expect(canonicalShortcut("Control+=")).toBe("Control+=");
  });
});

describe("shortcutOfPress", () => {
  it("reads the shifted plus and underscore as the unshifted key", () => {
    expect(shortcutOfPress({ ...noKeys, key: "+", ctrlKey: true, shiftKey: true })).toBe(
      "Control+=",
    );
    expect(shortcutOfPress({ ...noKeys, key: "_", ctrlKey: true, shiftKey: true })).toBe(
      "Control+-",
    );
    expect(shortcutOfPress({ ...noKeys, key: "=", ctrlKey: true, shiftKey: true })).toBe(
      "Control+=",
    );
  });

  it("reads the shortcut of a key press", () => {
    expect(shortcutOfPress({ ...noKeys, key: "k", ctrlKey: true, shiftKey: true })).toBe(
      "Control+Shift+K",
    );
    expect(shortcutOfPress({ ...noKeys, key: ".", metaKey: true })).toBe("Meta+.");
  });

  it("ignores a lone modifier and a plain key", () => {
    expect(shortcutOfPress({ ...noKeys, key: "Control", ctrlKey: true })).toBeNull();
    expect(shortcutOfPress({ ...noKeys, key: "a" })).toBeNull();
  });
});

describe("effectiveShortcut", () => {
  it("uses the override, an empty override unbinds, and the fallback otherwise", () => {
    expect(effectiveShortcut("Control+.", {}, "action:toggleFocus")).toBe("Control+.");
    expect(
      effectiveShortcut(
        "Control+.",
        { "action:toggleFocus": "Control+Shift+F" },
        "action:toggleFocus",
      ),
    ).toBe("Control+Shift+F");
    expect(
      effectiveShortcut("Control+.", { "action:toggleFocus": "" }, "action:toggleFocus"),
    ).toBeNull();
  });
});

describe("shortcutConflicts", () => {
  it("names every target that shares a shortcut with another", () => {
    expect(
      shortcutConflicts([
        { id: "a", shortcut: "Control+K" },
        { id: "b", shortcut: "Control+K" },
        { id: "c", shortcut: "Control+J" },
        { id: "d", shortcut: null },
      ]),
    ).toEqual(["a", "b"]);
  });
});

describe("targetForPress", () => {
  it("finds the target bound to the pressed shortcut", () => {
    const targets = [
      { id: "a", shortcut: "Control+K" },
      { id: "b", shortcut: null },
    ];
    expect(targetForPress(targets, { ...noKeys, key: "k", ctrlKey: true })?.id).toBe("a");
    expect(targetForPress(targets, { ...noKeys, key: "j", ctrlKey: true })).toBeUndefined();
  });
});
