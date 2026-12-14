import type { MessageKey, Translate } from "../i18n";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import { type ShortcutPress, shortcutModifier } from "./focus";
import { terminalCommand } from "./follow";
import { filterByFields } from "./fuzzy";
import { type ListboxKeyAction, listboxKeyAction } from "./listbox";
import { accountDetailOf } from "./newSession";
import { type AccountLimits, maxUsedPercent } from "./providers";
import { initials, type Session } from "./sessions";
import { type SettingsSection, settingsSections } from "./settings";
import type { ContributedAction } from "./surfaces";

export type PaletteActionId = "newSession" | "reconnect" | "toggleFocus" | "togglePanel";

export type PaletteGroup =
  | "current"
  | "accounts"
  | "actions"
  | "sessions"
  | "settings"
  | "commands"
  | "plugins";

export type PaletteCommand =
  | { kind: "action"; action: PaletteActionId }
  | { kind: "select"; name: string }
  | { kind: "account"; session: string; profile: string }
  | { kind: "settings"; section: SettingsSection }
  | { kind: "copy"; text: string }
  | { kind: "run"; verb: DaemonVerb }
  | { kind: "usage"; verb: DaemonVerb }
  | { kind: "open"; view: string };

export type PaletteChoice = Extract<
  PaletteCommand,
  { kind: "action" | "select" | "account" | "settings" | "open" }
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
  command: PaletteCommand;
}

export interface PaletteSource {
  sessions: Session[];
  current: Session | null;
  accounts: AccountLimits[];
  verbs: DaemonVerb[];
  translate: Translate;
  contributed?: ContributedAction[];
}

const actionLabels = {
  newSession: "palette.action.newSession",
  reconnect: "palette.action.reconnect",
  toggleFocus: "palette.action.toggleFocus",
  togglePanel: "palette.action.togglePanel",
} as const;

const settingsLabels = {
  providers: "settings.nav.providers",
  skills: "settings.nav.skills",
  mcp: "settings.nav.mcp",
  memory: "settings.nav.memory",
  approvals: "settings.nav.approvals",
  hosts: "settings.nav.hosts",
  worktrees: "settings.nav.worktrees",
  privacy: "settings.nav.privacy",
  health: "settings.nav.health",
} as const satisfies Record<SettingsSection, MessageKey>;

export function buildPaletteEntries(source: PaletteSource): PaletteEntry[] {
  return [
    ...currentEntries(source),
    ...accountEntries(source),
    ...actionEntries(source),
    ...sessionEntries(source),
    ...settingsEntries(source),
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
    badge: null,
    statusLabel: null,
    note: null,
    command: { kind: "open", view },
  }));
}

function settingsEntries({ translate }: PaletteSource): PaletteEntry[] {
  return settingsSections.map((section) => ({
    key: `settings:${section}`,
    group: "settings",
    label: translate(settingsLabels[section]),
    detail: "",
    badge: null,
    statusLabel: null,
    note: null,
    command: { kind: "settings", section },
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
      badge: entry.account.charAt(0).toUpperCase(),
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

function actionEntries({ translate }: PaletteSource): PaletteEntry[] {
  return (Object.keys(actionLabels) as PaletteActionId[]).map((action) => ({
    key: `action:${action}`,
    group: "actions",
    label: translate(actionLabels[action]),
    detail: "",
    badge: null,
    statusLabel: null,
    note: null,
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
