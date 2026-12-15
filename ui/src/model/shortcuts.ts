export const shortcutModifiers = ["Control", "Meta", "Alt", "Shift"] as const;

type ShortcutModifier = (typeof shortcutModifiers)[number];

const modifierAliases: Record<string, ShortcutModifier> = {
  control: "Control",
  ctrl: "Control",
  meta: "Meta",
  cmd: "Meta",
  alt: "Alt",
  option: "Alt",
  shift: "Shift",
};

const modifierKeys = new Set<string>(shortcutModifiers);

const unshiftedKeys = new Map<string, string>([
  ["+", "="],
  ["_", "-"],
]);

const shiftFoldedKeys = new Set<string>([...unshiftedKeys.keys(), ...unshiftedKeys.values()]);

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export interface ShortcutTarget {
  id: string;
  shortcut: string | null;
}

function keyOf(text: string): string | null {
  if (/^[a-z0-9]$/i.test(text)) {
    return text.toUpperCase();
  }
  return /^[.,/;'\-=[\]\\`]$/.test(text) ? text : null;
}

export function canonicalShortcut(text: string): string | null {
  const parts = text.split("+").map((part) => part.trim());
  const key = keyOf(parts.pop() ?? "");
  if (key === null) {
    return null;
  }
  const given = new Set<ShortcutModifier>();
  for (const part of parts) {
    const modifier = modifierAliases[part.toLowerCase()];
    if (modifier === undefined || given.has(modifier)) {
      return null;
    }
    given.add(modifier);
  }
  const hasBase = [...given].some((modifier) => modifier !== "Shift");
  if (!hasBase) {
    return null;
  }
  if (given.has("Shift") && shiftFoldedKeys.has(key)) {
    return null;
  }
  const ordered = shortcutModifiers.filter((modifier) => given.has(modifier));
  return [...ordered, key].join("+");
}

export function isShortcut(value: string): boolean {
  return canonicalShortcut(value) === value;
}

export function shortcutOfPress(press: KeyPress): string | null {
  if (modifierKeys.has(press.key)) {
    return null;
  }
  const key = unshiftedKeys.get(press.key) ?? press.key;
  const modifiers: string[] = [];
  if (press.ctrlKey) {
    modifiers.push("Control");
  }
  if (press.metaKey) {
    modifiers.push("Meta");
  }
  if (press.altKey) {
    modifiers.push("Alt");
  }
  if (press.shiftKey && !shiftFoldedKeys.has(key)) {
    modifiers.push("Shift");
  }
  return canonicalShortcut([...modifiers, key].join("+"));
}

export function effectiveShortcut(
  fallback: string | null,
  overrides: Record<string, string>,
  id: string,
): string | null {
  const override = overrides[id];
  if (override === undefined) {
    return fallback;
  }
  return override === "" ? null : override;
}

export function shortcutConflicts(targets: ShortcutTarget[]): string[] {
  const counts = new Map<string, number>();
  for (const target of targets) {
    if (target.shortcut !== null) {
      counts.set(target.shortcut, (counts.get(target.shortcut) ?? 0) + 1);
    }
  }
  return targets
    .filter((target) => target.shortcut !== null && (counts.get(target.shortcut) ?? 0) > 1)
    .map((target) => target.id);
}

export function targetForPress<T extends ShortcutTarget>(
  targets: T[],
  press: KeyPress,
): T | undefined {
  const shortcut = shortcutOfPress(press);
  if (shortcut === null) {
    return undefined;
  }
  return targets.find((target) => target.shortcut === shortcut);
}
