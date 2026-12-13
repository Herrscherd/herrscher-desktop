import type { Translate } from "../i18n";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import { focusShortcutKeys, type ShortcutPress, shortcutModifier } from "./focus";
import { filterByQuery } from "./fuzzy";
import { type ListboxKeyAction, listboxKeyAction } from "./listbox";
import type { ContributedAction } from "./surfaces";

export type PaletteActionId = "newSession" | "reconnect" | "toggleFocus" | "togglePanel";

export type PaletteGroup = "actions" | "sessions" | "commands" | "plugins";

export type PaletteCommand =
  | { kind: "action"; action: PaletteActionId }
  | { kind: "select"; name: string }
  | { kind: "run"; verb: DaemonVerb }
  | { kind: "usage"; verb: DaemonVerb }
  | { kind: "open"; view: string };

export type PaletteChoice = Extract<PaletteCommand, { kind: "action" | "select" | "open" }>;

export interface PaletteEntry {
  key: string;
  group: PaletteGroup;
  label: string;
  detail: string;
  shortcut: string | null;
  command: PaletteCommand;
}

export interface PaletteSource {
  sessions: string[];
  verbs: DaemonVerb[];
  platform: string;
  translate: Translate;
  contributed?: ContributedAction[];
}

const actionLabels = {
  newSession: "palette.action.newSession",
  reconnect: "palette.action.reconnect",
  toggleFocus: "palette.action.toggleFocus",
  togglePanel: "palette.action.togglePanel",
} as const;

export function buildPaletteEntries(source: PaletteSource): PaletteEntry[] {
  return [
    ...actionEntries(source),
    ...sessionEntries(source),
    ...verbEntries(source),
    ...contributedEntries(source),
  ];
}

function contributedEntries({ contributed = [], translate }: PaletteSource): PaletteEntry[] {
  return contributed.map(({ key, label, view }) => ({
    key: `plugin:${key}`,
    group: "plugins",
    label,
    detail: translate("palette.detail.plugin"),
    shortcut: null,
    command: { kind: "open", view },
  }));
}

function actionEntries({ platform, translate }: PaletteSource): PaletteEntry[] {
  const focusShortcut = focusShortcutKeys(shortcutModifier(platform));
  return (Object.keys(actionLabels) as PaletteActionId[]).map((action) => ({
    key: `action:${action}`,
    group: "actions",
    label: translate(actionLabels[action]),
    detail: "",
    shortcut: action === "toggleFocus" ? focusShortcut : null,
    command: { kind: "action", action },
  }));
}

function sessionEntries({ sessions, translate }: PaletteSource): PaletteEntry[] {
  return sessions.map((name) => ({
    key: `session:${name}`,
    group: "sessions",
    label: name,
    detail: translate("palette.detail.session"),
    shortcut: null,
    command: { kind: "select", name },
  }));
}

function verbEntries({ verbs }: PaletteSource): PaletteEntry[] {
  return verbs.map((verb) => ({
    key: `command:${verbKey(verb)}`,
    group: "commands",
    label: verbKey(verb),
    detail: verbUsage(verb),
    shortcut: null,
    command: isSafeReadVerb(verb) ? { kind: "run", verb } : { kind: "usage", verb },
  }));
}

export function filterPaletteEntries(entries: PaletteEntry[], query: string): PaletteEntry[] {
  return filterByQuery(entries, query, (entry) => entry.label);
}

export interface PaletteKeyPress {
  key: string;
  isComposing: boolean;
}

export function paletteKeyAction(press: PaletteKeyPress): ListboxKeyAction | null {
  if (press.isComposing) {
    return null;
  }
  return listboxKeyAction(press.key);
}

export interface PalettePress extends ShortcutPress {
  shiftKey: boolean;
}

export function isPaletteShortcut(press: PalettePress, platform: string): boolean {
  if (press.repeat || press.altKey || press.shiftKey || press.key.toLowerCase() !== "k") {
    return false;
  }
  return shortcutModifier(platform) === "meta"
    ? press.metaKey && !press.ctrlKey
    : press.ctrlKey && !press.metaKey;
}
