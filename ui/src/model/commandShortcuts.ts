import { focusShortcutKeys, shortcutModifier } from "./focus";
import { effectiveShortcut, type ShortcutTarget } from "./shortcuts";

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
