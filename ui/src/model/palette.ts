import type { Translate } from "../i18n";
import { type ActionId, actionDeclarations, paletteActionsIn, shortcutOfAction } from "./actions";
import { brandInitial } from "./agents";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import { terminalCommand } from "./follow";
import { filterByFields } from "./fuzzy";
import { accountDetailOf } from "./newSession";
import { type ProjectMark, projectMarkOf, projectMonogram } from "./projects";
import { type AccountLimits, maxUsedPercent } from "./providers";
import type { SettingsGroup, Text } from "./registry";
import { type Session, titleOf } from "./sessions";
import type { ShortcutTarget } from "./shortcuts";
import type { ContributedAction } from "./surfaces";

export type PaletteGroup =
  | "current"
  | "accounts"
  | "actions"
  | "sessions"
  | "settings"
  | "commands"
  | "plugins";

export type PaletteCommand =
  | { kind: "action"; action: ActionId }
  | { kind: "select"; name: string }
  | { kind: "account"; session: string; profile: string }
  | { kind: "settings"; section: string }
  | { kind: "copy"; text: string }
  | { kind: "run"; verb: DaemonVerb }
  | { kind: "usage"; verb: DaemonVerb }
  | { kind: "open"; view: string }
  | { kind: "layout"; name: string };

export type PaletteChoice = Extract<
  PaletteCommand,
  { kind: "action" | "select" | "account" | "settings" | "open" | "layout" }
>;

export type PaletteIcon = "terminal";

export interface PaletteEntry {
  key: string;
  group: PaletteGroup;
  label: string;
  detail: string;
  badge: string | null;
  icon?: PaletteIcon;
  statusLabel: string | null;
  note: string | null;
  shortcut?: string | null;
  command: PaletteCommand;
}

export interface PaletteSource {
  sessions: Session[];
  current: Session | null;
  accounts: AccountLimits[];
  verbs: DaemonVerb[];
  translate: Translate;
  label: (text: Text) => string;
  settings: SettingsGroup[];
  contributed?: ContributedAction[];
  layouts?: string[];
  projects: ProjectMark[];
  view: string;
  shortcuts: ShortcutTarget[];
}

export function buildPaletteEntries(source: PaletteSource): PaletteEntry[] {
  return [
    ...currentEntries(source),
    ...accountEntries(source),
    ...actionEntries(source),
    ...sessionEntries(source),
    ...settingsEntries(source),
    ...verbEntries(source),
    ...contributedEntries(source),
    ...layoutEntries(source),
  ];
}

function layoutEntries({ layouts = [], translate }: PaletteSource): PaletteEntry[] {
  return layouts.map((name) => ({
    key: `layout:${name}`,
    group: "commands",
    label: name,
    detail: translate("layouts.recall"),
    badge: null,
    statusLabel: null,
    note: null,
    command: { kind: "layout", name },
  }));
}

function contributedEntries({ contributed = [], translate }: PaletteSource): PaletteEntry[] {
  return contributed.map(({ key, label, view }) => ({
    key: `plugin:${key}`,
    group: "plugins",
    label,
    detail: translate("palette.detail.plugin"),
    badge: null,
    statusLabel: null,
    note: null,
    command: { kind: "open", view },
  }));
}

function settingsEntries({ settings, label }: PaletteSource): PaletteEntry[] {
  return settings
    .flatMap((group) => group.sections)
    .map((section) => ({
      key: `settings:${section.id}`,
      group: "settings",
      label: label(section.text),
      detail: "",
      badge: null,
      statusLabel: null,
      note: null,
      command: { kind: "settings", section: section.id },
    }));
}

function currentEntries({ current, translate }: PaletteSource): PaletteEntry[] {
  if (current === null) {
    return [];
  }
  return [
    {
      key: "current:copy-terminal",
      group: "current",
      label: translate("palette.action.copyTerminal"),
      detail: terminalCommand,
      badge: null,
      icon: "terminal",
      statusLabel: null,
      note: null,
      command: { kind: "copy", text: terminalCommand },
    },
  ];
}

function accountEntries({ current, accounts, translate }: PaletteSource): PaletteEntry[] {
  if (current === null) {
    return [];
  }
  return accounts
    .filter(
      (entry) =>
        entry.vendor === current.agent && entry.account !== "" && entry.account !== current.account,
    )
    .map((entry) => ({
      key: `account:${entry.vendor}:${entry.account}`,
      group: "accounts",
      label: translate("palette.account.continue", { account: entry.account }),
      detail: quotaDetail(entry, translate),
      badge: brandInitial(entry.account) || null,
      statusLabel: null,
      note: translate("palette.account.hot"),
      command: { kind: "account", session: current.name, profile: entry.account },
    }));
}

function quotaDetail(entry: AccountLimits, translate: Translate): string {
  const plan = accountDetailOf(entry);
  const percent = maxUsedPercent(entry);
  if (percent === null) {
    return plan;
  }
  return translate("palette.account.quota", { plan, percent: String(percent) });
}

function actionEntries({ current, view, shortcuts, translate }: PaletteSource): PaletteEntry[] {
  return paletteActionsIn(view, { hasSelection: current !== null }).map((action) => ({
    key: `action:${action}`,
    group: "actions",
    label: translate(actionDeclarations[action].label),
    detail: "",
    badge: null,
    statusLabel: null,
    note: null,
    shortcut: shortcutTextOf(action, shortcuts),
    command: { kind: "action", action },
  }));
}

function shortcutTextOf(action: ActionId, shortcuts: ShortcutTarget[]): string | null {
  const id = shortcutOfAction(action);
  return shortcuts.find((target) => target.id === id)?.shortcut ?? null;
}

function sessionEntries({ sessions, projects, translate }: PaletteSource): PaletteEntry[] {
  return sessions.map((session) => ({
    key: `session:${session.name}`,
    group: "sessions",
    label: titleOf(session),
    detail: "",
    badge: projectMonogram(projectMarkOf(session.project, projects)),
    statusLabel: session.status === "running" ? translate("status.running") : null,
    note: null,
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
    note: null,
    command: isSafeReadVerb(verb) ? { kind: "run", verb } : { kind: "usage", verb },
  }));
}

export function filterPaletteEntries(entries: PaletteEntry[], query: string): PaletteEntry[] {
  return filterByFields(entries, query, (entry) => [entry.label, entry.detail]);
}
