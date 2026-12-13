import { focusShortcutKeys, shortcutModifier } from "./focus";
import { effectiveShortcut, type KeyPress, type ShortcutTarget, targetForPress } from "./shortcuts";

export const builtinShortcutIds = ["palette", "focus"] as const;

export type BuiltinShortcutId = (typeof builtinShortcutIds)[number];

export function defaultShortcutOf(id: BuiltinShortcutId, platform: string): string {
  const modifier = shortcutModifier(platform);
  return id === "palette"
    ? `${modifier === "meta" ? "Meta" : "Control"}+K`
    : focusShortcutKeys(modifier);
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

export function commandForPress(targets: ShortcutTarget[], press: PressedKey): string | undefined {
  if (press.repeat) {
    return undefined;
  }
  return targetForPress(targets, press)?.id;
}
