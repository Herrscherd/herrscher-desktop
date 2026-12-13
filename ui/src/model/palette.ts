import type { Translate } from "../i18n";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import { focusShortcutKeys, type ShortcutPress, shortcutModifier } from "./focus";
import { terminalCommand } from "./follow";
import { filterByQuery } from "./fuzzy";
import { type ListboxKeyAction, listboxKeyAction } from "./listbox";
import { initials, type Session } from "./sessions";

export type PaletteActionId = "newSession" | "reconnect" | "toggleFocus" | "togglePanel";

export type PaletteGroup = "current" | "actions" | "sessions" | "commands";

export type PaletteCommand =
  | { kind: "action"; action: PaletteActionId }
  | { kind: "select"; name: string }
  | { kind: "copy"; text: string }
  | { kind: "run"; verb: DaemonVerb }
  | { kind: "usage"; verb: DaemonVerb };

export type PaletteChoice = Extract<PaletteCommand, { kind: "action" | "select" }>;

export interface PaletteEntry {
  key: string;
  group: PaletteGroup;
  label: string;
  detail: string;
  badge: string | null;
  statusLabel: string | null;
  shortcut: string | null;
  command: PaletteCommand;
}

export interface PaletteSource {
  sessions: Session[];
  current: Session | null;
  verbs: DaemonVerb[];
  platform: string;
  translate: Translate;
}

const actionLabels = {
  newSession: "palette.action.newSession",
  reconnect: "palette.action.reconnect",
  toggleFocus: "palette.action.toggleFocus",
  togglePanel: "palette.action.togglePanel",
} as const;

export function buildPaletteEntries(source: PaletteSource): PaletteEntry[] {
  return [
    ...currentEntries(source),
    ...actionEntries(source),
    ...sessionEntries(source),
    ...verbEntries(source),
  ];
}

function currentEntries({ current, translate }: PaletteSource): PaletteEntry[] {
  if (current === null) {
    return [];
  }
  return [
    {
      key: "current:copy-terminal",
      group: "current",
      label: translate("palette.action.copyAttach"),
      detail: terminalCommand,
      badge: null,
      statusLabel: null,
      shortcut: null,
      command: { kind: "copy", text: terminalCommand },
    },
  ];
}

function actionEntries({ platform, translate }: PaletteSource): PaletteEntry[] {
  const focusShortcut = focusShortcutKeys(shortcutModifier(platform));
  return (Object.keys(actionLabels) as PaletteActionId[]).map((action) => ({
    key: `action:${action}`,
    group: "actions",
    label: translate(actionLabels[action]),
    detail: "",
    badge: null,
    statusLabel: null,
    shortcut: action === "toggleFocus" ? focusShortcut : null,
    command: { kind: "action", action },
  }));
}

function sessionEntries({ sessions, translate }: PaletteSource): PaletteEntry[] {
  return sessions.map((session) => ({
    key: `session:${session.name}`,
    group: "sessions",
    label: session.name,
    detail: session.task,
    badge: initials(session.project),
    statusLabel: session.status === "running" ? translate("status.running") : null,
    shortcut: null,
    command: { kind: "select", name: session.name },
  }));
}

function verbEntries({ verbs }: PaletteSource): PaletteEntry[] {
  return verbs.map((verb) => ({
    key: `command:${verbKey(verb)}`,
    group: "commands",
    label: verbKey(verb),
    detail: verbUsage(verb),
    badge: null,
    statusLabel: null,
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
