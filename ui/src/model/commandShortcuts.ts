import type { MessageKey, Translate } from "../i18n";
import { shortcutModifier } from "./focus";
import { effectiveShortcut, type KeyPress, type ShortcutTarget, targetForPress } from "./shortcuts";
import type { ZoomAction } from "./zoom";

export const builtinShortcutIds = [
  "palette",
  "focus",
  "surfaces",
  "zoomIn",
  "zoomOut",
  "zoomReset",
] as const;

export type BuiltinShortcutId = (typeof builtinShortcutIds)[number];

const builtinKeys = {
  palette: "K",
  focus: ".",
  surfaces: "Shift+O",
  zoomIn: "=",
  zoomOut: "-",
  zoomReset: "0",
} as const satisfies Record<BuiltinShortcutId, string>;

export const viewKeys = {
  launch: "Enter",
  reviewNext: "J",
  reviewPrevious: "K",
  reviewComment: "C",
} as const;

export function isBuiltinShortcutId(id: string | undefined): id is BuiltinShortcutId {
  return builtinShortcutIds.some((builtin) => builtin === id);
}

export function primaryModifierOf(platform: string): "Control" | "Meta" {
  return shortcutModifier(platform) === "meta" ? "Meta" : "Control";
}

export function defaultShortcutOf(id: BuiltinShortcutId, platform: string): string {
  return `${primaryModifierOf(platform)}+${builtinKeys[id]}`;
}

export function launchShortcutOf(platform: string): string {
  return `${primaryModifierOf(platform)}+${viewKeys.launch}`;
}

export function shortcutOf(
  id: BuiltinShortcutId,
  platform: string,
  overrides: Record<string, string>,
): string | null {
  return effectiveShortcut(defaultShortcutOf(id, platform), overrides, id);
}

export function builtinShortcutTargets(
  platform: string,
  overrides: Record<string, string>,
): ShortcutTarget[] {
  return builtinShortcutIds.map((id) => ({ id, shortcut: shortcutOf(id, platform, overrides) }));
}

const partLabels = new Map<string, MessageKey>([
  ["Control", "focus.modifier.ctrl"],
  ["Meta", "focus.modifier.meta"],
  ["Alt", "keys.alt"],
  ["Shift", "keys.shift"],
  ["Enter", "keys.enter"],
  ["Escape", "keys.escape"],
]);

export function shortcutKeysOf(shortcut: string | null, translate: Translate): string[] {
  if (shortcut === null) {
    return [];
  }
  return shortcut.split("+").map((part) => {
    const key = partLabels.get(part);
    return key === undefined ? part : translate(key);
  });
}

export function zoomActionOf(id: string | undefined): ZoomAction | undefined {
  switch (id) {
    case "zoomIn":
      return "in";
    case "zoomOut":
      return "out";
    case "zoomReset":
      return "reset";
    default:
      return undefined;
  }
}

export interface PressedKey extends KeyPress {
  repeat: boolean;
}

export function commandForPress(targets: ShortcutTarget[], press: PressedKey): string | undefined {
  const id = targetForPress(targets, press)?.id;
  if (id === undefined || (press.repeat && zoomActionOf(id) === undefined)) {
    return undefined;
  }
  return id;
}
