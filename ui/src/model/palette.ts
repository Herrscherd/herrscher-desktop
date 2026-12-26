import type { Translate } from "../i18n";
import {
  type ActionId,
  actionDeclarations,
  paletteActionsIn,
  type ScreenActionId,
  shortcutOfAction,
} from "./actions";
import { brandInitial } from "./agents";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import { terminalCommand } from "./follow";
import { filterByFields } from "./fuzzy";
import type { SessionBadge } from "./groups";
import { accountDetailOf } from "./newSession";
import { type ProjectMark, projectMarkOf, projectMonogram } from "./projects";
import { type AccountLimits, maxUsedPercent } from "./providers";
import type { SettingsGroup, Text } from "./registry";
import { type Session, titleOf } from "./sessions";
import type { ShortcutTarget } from "./shortcuts";
import type { ContributedAction } from "./surfaces";
import { elapsedSince, elapsedText } from "./time";
import type { VendorNames } from "./vendors";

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
  statusTone?: PaletteStatusTone | undefined;
  note: string | null;
  shortcut?: string | null;
  command: PaletteCommand;
}

export type PaletteStatusTone = "info" | "warn";

export interface PaletteSource {
  sessions: Session[];
  badgeOf: (session: Session) => SessionBadge;
  now: number;
  current: Session | null;
  accounts: AccountLimits[];
  verbs: DaemonVerb[];
  vendorName: VendorNames;
  translate: Translate;
  label: (text: Text) => string;
  settings: SettingsGroup[];
  contributed?: ContributedAction[];
  layouts?: string[];
  projects: ProjectMark[];
  view: string;
  offered?: readonly ScreenActionId[];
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

function accountEntries({
  current,
  accounts,
  vendorName,
  translate,
}: PaletteSource): PaletteEntry[] {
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
      detail: quotaDetail(entry, vendorName, translate),
      badge: brandInitial(entry.account) || null,
      statusLabel: null,
      note: translate("palette.account.hot"),
      command: { kind: "account", session: current.name, profile: entry.account },
    }));
}

function quotaDetail(entry: AccountLimits, vendorName: VendorNames, translate: Translate): string {
  const plan = accountDetailOf(entry, vendorName, translate);
  const percent = maxUsedPercent(entry);
  if (percent === null) {
    return plan;
  }
  return translate("palette.account.quota", { plan, percent: String(percent) });
}

function actionEntries({
  current,
  view,
  offered = [],
  shortcuts,
  translate,
}: PaletteSource): PaletteEntry[] {
  return paletteActionsIn(view, { hasSelection: current !== null, offered }).map((action) => ({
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

function sessionEntries({
  sessions,
  projects,
  badgeOf,
  now,
  translate,
}: PaletteSource): PaletteEntry[] {
  return sessions.map((session) => {
    const status = sessionStatusOf(badgeOf(session).kind, translate);
    return {
      key: `session:${session.name}`,
      group: "sessions",
      label: titleOf(session),
      detail: sessionDetailOf(session, now, translate),
      badge: projectMonogram(projectMarkOf(session.project, projects)),
      statusLabel: status?.label ?? null,
      statusTone: status?.tone,
      note: null,
      command: { kind: "select", name: session.name },
    };
  });
}

function sessionStatusOf(
  kind: SessionBadge["kind"],
  translate: Translate,
): { label: string; tone: PaletteStatusTone } | null {
  switch (kind) {
    case "awaiting":
      return { label: translate("status.approval"), tone: "warn" };
    case "working":
      return { label: translate("status.working"), tone: "info" };
    default:
      return null;
  }
}

function sessionDetailOf(session: Session, now: number, translate: Translate): string {
  if (session.gateways.length === 0) {
    return "";
  }
  const gateways = session.gateways.join(", ");
  const startedAt = session.usage?.startedAt ?? null;
  if (startedAt === null) {
    return translate("palette.detail.followed", { gateways });
  }
  const age = elapsedText(elapsedSince(startedAt, now), translate);
  return translate("palette.detail.followedSince", { gateways, age });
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
