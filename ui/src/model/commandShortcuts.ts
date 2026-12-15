import { focusShortcutKeys, shortcutModifier } from "./focus";
import { effectiveShortcut, type KeyPress, type ShortcutTarget, targetForPress } from "./shortcuts";
import type { ZoomAction } from "./zoom";

export const builtinShortcutIds = ["palette", "focus", "zoomIn", "zoomOut", "zoomReset"] as const;

export type BuiltinShortcutId = (typeof builtinShortcutIds)[number];

export function defaultShortcutOf(id: BuiltinShortcutId, platform: string): string {
  const modifier = shortcutModifier(platform);
  const primary = modifier === "meta" ? "Meta" : "Control";
  switch (id) {
    case "palette":
      return `${primary}+K`;
    case "focus":
      return focusShortcutKeys(modifier);
    case "zoomIn":
      return `${primary}+=`;
    case "zoomOut":
      return `${primary}+-`;
    case "zoomReset":
      return `${primary}+0`;
  }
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

export function builtinShortcutTargets(
  platform: string,
  overrides: Record<string, string>,
): ShortcutTarget[] {
  return builtinShortcutIds.map((id) => ({
    id,
    shortcut: effectiveShortcut(defaultShortcutOf(id, platform), overrides, id),
  }));
}

export interface PressedKey extends KeyPress {
  repeat: boolean;
}

const builtinRepeats: Record<BuiltinShortcutId, boolean> = {
  palette: false,
  focus: false,
  zoomIn: true,
  zoomOut: true,
  zoomReset: true,
};

function isBuiltinShortcutId(id: string): id is BuiltinShortcutId {
  return builtinShortcutIds.some((builtin) => builtin === id);
}

function repeatsWhenHeld(id: string): boolean {
  return isBuiltinShortcutId(id) && builtinRepeats[id];
}

export function commandForPress(targets: ShortcutTarget[], press: PressedKey): string | undefined {
  const id = targetForPress(targets, press)?.id;
  if (id === undefined || (press.repeat && !repeatsWhenHeld(id))) {
    return undefined;
  }
  return id;
}
