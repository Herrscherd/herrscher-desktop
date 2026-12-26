import { describe, expect, it } from "vitest";
import { type Translate, translator } from "../i18n";
import {
  builtinShortcutIds,
  builtinShortcutTargets,
  commandForPress,
  defaultShortcutOf,
  isBuiltinShortcutId,
  launchShortcutOf,
  primaryModifierOf,
  shortcutKeysOf,
  zoomActionOf,
} from "./commandShortcuts";
import { canonicalShortcut } from "./shortcuts";

const translate: Translate = translator("fr");

const press = (
  key: string,
  modifiers: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey", boolean>> = {},
  repeat = false,
) => ({
  key,
  ctrlKey: modifiers.ctrlKey ?? false,
  metaKey: modifiers.metaKey ?? false,
  altKey: false,
  shiftKey: modifiers.shiftKey ?? false,
  repeat,
});

describe("built-in shortcuts", () => {
  it("uses the platform modifier by default", () => {
    expect(defaultShortcutOf("palette", "Linux x86_64")).toBe("Control+K");
    expect(defaultShortcutOf("focus", "Linux x86_64")).toBe("Control+.");
    expect(defaultShortcutOf("palette", "MacIntel")).toBe("Meta+K");
    expect(defaultShortcutOf("focus", "MacIntel")).toBe("Meta+.");
  });

  it("binds the zoom steps to the platform modifier with =, - and 0", () => {
    expect(defaultShortcutOf("zoomIn", "Linux x86_64")).toBe("Control+=");
    expect(defaultShortcutOf("zoomOut", "Linux x86_64")).toBe("Control+-");
    expect(defaultShortcutOf("zoomReset", "Linux x86_64")).toBe("Control+0");
    expect(defaultShortcutOf("zoomIn", "MacIntel")).toBe("Meta+=");
    expect(defaultShortcutOf("zoomOut", "MacIntel")).toBe("Meta+-");
    expect(defaultShortcutOf("zoomReset", "MacIntel")).toBe("Meta+0");
  });

  it("applies overrides and disables an empty one", () => {
    const targets = builtinShortcutTargets("Linux", { palette: "Control+J", focus: "" });
    expect(targets).toEqual([
      { id: "palette", shortcut: "Control+J" },
      { id: "focus", shortcut: null },
      { id: "surfaces", shortcut: "Control+Shift+O" },
      { id: "zoomIn", shortcut: "Control+=" },
      { id: "zoomOut", shortcut: "Control+-" },
      { id: "zoomReset", shortcut: "Control+0" },
    ]);
  });
});

describe("platform modifier", () => {
  it("is Command on macOS and Control elsewhere", () => {
    expect(primaryModifierOf("MacIntel")).toBe("Meta");
    expect(primaryModifierOf("Linux x86_64")).toBe("Control");
    expect(primaryModifierOf("Win32")).toBe("Control");
  });

  it("derives the launch shortcut from the same modifier", () => {
    expect(launchShortcutOf("Linux x86_64")).toBe("Control+Enter");
    expect(launchShortcutOf("MacIntel")).toBe("Meta+Enter");
  });

  it("names the built-in ids it accepts", () => {
    expect(isBuiltinShortcutId("palette")).toBe(true);
    expect(isBuiltinShortcutId("toggleFocus")).toBe(false);
    expect(isBuiltinShortcutId(undefined)).toBe(false);
  });
});

describe("shortcut tokens", () => {
  it("translates the modifier and key names and keeps the other parts raw", () => {
    expect(shortcutKeysOf("Control+Enter", translate)).toEqual(["Ctrl", "↵"]);
    expect(shortcutKeysOf("Meta+.", translate)).toEqual(["⌘", "."]);
  });

  it("has no token for a missing shortcut", () => {
    expect(shortcutKeysOf(null, translate)).toEqual([]);
  });
});

describe("built-in shortcut presses", () => {
  const targets = builtinShortcutTargets("Linux", {});

  it("runs the command bound to a press and ignores the other keys", () => {
    expect(builtinShortcutIds).toEqual([
      "palette",
      "focus",
      "surfaces",
      "zoomIn",
      "zoomOut",
      "zoomReset",
    ]);
    expect(commandForPress(targets, press("k", { ctrlKey: true }))).toBe("palette");
    expect(commandForPress(targets, press(".", { ctrlKey: true }))).toBe("focus");
    expect(commandForPress(targets, press("k"))).toBeUndefined();
  });

  it("ignores a held key so one press runs one command", () => {
    expect(commandForPress(targets, press("k", { ctrlKey: true }, true))).toBeUndefined();
    expect(commandForPress(targets, press(".", { ctrlKey: true }, true))).toBeUndefined();
  });

  it("repeats a zoom step while its key is held", () => {
    expect(commandForPress(targets, press("=", { ctrlKey: true }, true))).toBe("zoomIn");
    expect(commandForPress(targets, press("-", { ctrlKey: true }, true))).toBe("zoomOut");
    expect(commandForPress(targets, press("0", { ctrlKey: true }, true))).toBe("zoomReset");
  });

  it("does not run a command on Escape, which closes overlays instead", () => {
    expect(commandForPress(targets, press("Escape"))).toBeUndefined();
    expect(commandForPress(targets, press("Escape", { ctrlKey: true }))).toBeUndefined();
  });

  it("cannot bind Escape as a shortcut", () => {
    expect(canonicalShortcut("Escape")).toBeNull();
    expect(canonicalShortcut("Control+Escape")).toBeNull();
  });

  it("follows a rebound shortcut and frees the default one", () => {
    const rebound = builtinShortcutTargets("Linux", { palette: "Control+J" });
    expect(commandForPress(rebound, press("j", { ctrlKey: true }))).toBe("palette");
    expect(commandForPress(rebound, press("k", { ctrlKey: true }))).toBeUndefined();
  });
});

describe("zoom presses", () => {
  const linux = builtinShortcutTargets("Linux x86_64", {});
  const mac = builtinShortcutTargets("MacIntel", {});

  it("zooms in on Control with = or the + typed with Shift, on Linux and Windows", () => {
    expect(commandForPress(linux, press("=", { ctrlKey: true }))).toBe("zoomIn");
    expect(commandForPress(linux, press("+", { ctrlKey: true, shiftKey: true }))).toBe("zoomIn");
  });

  it("zooms out on Control with - or the _ typed with Shift, and resets on Control with 0", () => {
    expect(commandForPress(linux, press("-", { ctrlKey: true }))).toBe("zoomOut");
    expect(commandForPress(linux, press("_", { ctrlKey: true, shiftKey: true }))).toBe("zoomOut");
    expect(commandForPress(linux, press("0", { ctrlKey: true }))).toBe("zoomReset");
  });

  it("uses Command on macOS and ignores Control there", () => {
    expect(commandForPress(mac, press("=", { metaKey: true }))).toBe("zoomIn");
    expect(commandForPress(mac, press("0", { metaKey: true }))).toBe("zoomReset");
    expect(commandForPress(mac, press("=", { ctrlKey: true }))).toBeUndefined();
  });

  it("ignores Control with Command on macOS", () => {
    expect(commandForPress(mac, press("=", { ctrlKey: true, metaKey: true }))).toBeUndefined();
    expect(commandForPress(mac, press("0", { ctrlKey: true, metaKey: true }))).toBeUndefined();
  });

  it("ignores Command alone on Linux and Windows", () => {
    expect(commandForPress(linux, press("=", { metaKey: true }))).toBeUndefined();
    expect(commandForPress(linux, press("-", { metaKey: true }))).toBeUndefined();
  });

  it("ignores the zoom keys without a modifier", () => {
    expect(commandForPress(linux, press("="))).toBeUndefined();
    expect(commandForPress(mac, press("0"))).toBeUndefined();
  });

  it("maps each zoom command to its action and ignores the other commands", () => {
    expect(zoomActionOf("zoomIn")).toBe("in");
    expect(zoomActionOf("zoomOut")).toBe("out");
    expect(zoomActionOf("zoomReset")).toBe("reset");
    expect(zoomActionOf("palette")).toBeUndefined();
    expect(zoomActionOf(undefined)).toBeUndefined();
  });

  it("frees the default zoom key when the zoom step is rebound", () => {
    const rebound = builtinShortcutTargets("Linux", { zoomIn: "Control+J" });
    expect(commandForPress(rebound, press("=", { ctrlKey: true }))).toBeUndefined();
    expect(commandForPress(rebound, press("j", { ctrlKey: true }))).toBe("zoomIn");
  });
});
