import type { MessageKey, Translate } from "../i18n";
import {
  type ActionId,
  actionDeclarations,
  paletteActionsIn,
  type ScreenActionId,
  shortcutOfAction,
} from "./actions";
import { type DaemonVerb, isSafeReadVerb, verbKey, verbUsage } from "./commands";
import {
  attachCommand,
  type FollowMode,
  followModes,
  type GatewayRow,
  gatewayRows,
  titleParts,
} from "./follow";
import type { FollowLevel } from "./followPlace";
import type { ForgeIssue } from "./forge";
import { bestScore, startsWords } from "./fuzzy";
import { type GatewayCheck, gatewayTitle } from "./gateways";
import type { SessionBadge } from "./groups";
import { accountDetailOf, type SessionForm } from "./newSession";
import { type ProjectMark, projectMarkOf, projectMonogram } from "./projects";
import {
  type AccountFill,
  type AccountLimits,
  accountFillAt,
  accountInitialOf,
  accountTitleOf,
  maxUsedPercent,
} from "./providers";
import type { SettingsGroup, Text } from "./registry";
import { type Session, titleOf } from "./sessions";
import type { ShortcutTarget } from "./shortcuts";
import type { SkillOption } from "./skills";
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
  | "plugins"
  | "skills"
  | "issues";

export type PaletteCommand =
  | { kind: "action"; action: ActionId }
  | { kind: "select"; name: string }
  | { kind: "account"; session: string; profile: string }
  | { kind: "settings"; section: string }
  | { kind: "follow"; session: string; row: GatewayRow; mode: FollowMode }
  | { kind: "draft"; form: SessionForm }
  | { kind: "copy"; text: string }
  | { kind: "run"; verb: DaemonVerb }
  | { kind: "usage"; verb: DaemonVerb }
  | { kind: "open"; view: string }
  | { kind: "layout"; name: string };

export type PaletteChoice = Extract<
  PaletteCommand,
  {
    kind: "action" | "select" | "account" | "settings" | "open" | "layout" | "follow" | "draft";
  }
>;

export type PaletteMark =
  | { kind: "project"; monogram: string }
  | { kind: "account"; initial: string; fill: AccountFill }
  | { kind: "gateway"; name: string }
  | { kind: "section"; section: string }
  | { kind: "terminal" }
  | { kind: "issue" };

export interface PaletteEntry {
  key: string;
  group: PaletteGroup;
  label: string;
  detail: string;
  mark: PaletteMark | null;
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
  gatewayChecks: readonly GatewayCheck[];
  gatewaySettings: ReadonlyMap<string, readonly string[]>;
  skills?: readonly SkillOption[];
  issues?: readonly ForgeIssue[];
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
    ...skillEntries(source),
    ...issueEntries(source),
  ];
}

function layoutEntries({ layouts = [], translate }: PaletteSource): PaletteEntry[] {
  return layouts.map((name) => ({
    key: `layout:${name}`,
    group: "commands",
    label: name,
    detail: translate("layouts.recall"),
    mark: null,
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
    mark: null,
    statusLabel: null,
    note: null,
    command: { kind: "open", view },
  }));
}

function skillEntries({ skills = [], current }: PaletteSource): PaletteEntry[] {
  return skills.map((skill) => ({
    key: `skill:${skill.name}`,
    group: "skills",
    label: skill.label,
    detail: skill.description,
    mark: null,
    statusLabel: null,
    note: null,
    command: {
      kind: "draft",
      form: { project: current?.project ?? "", prompt: `/${skill.label} ` },
    },
  }));
}

function issueEntries({ issues = [], current }: PaletteSource): PaletteEntry[] {
  return issues.map((issue) => ({
    key: `issue:${issue.number}`,
    group: "issues",
    label: issue.title,
    detail: `#${issue.number}`,
    mark: { kind: "issue" },
    statusLabel: null,
    note: null,
    command: {
      kind: "draft",
      form: {
        project: current?.project ?? "",
        prompt: `#${issue.number} ${issue.title}`,
        branch: issue.branch === "" ? null : { name: issue.branch, origin: "issue" },
      },
    },
  }));
}

const gatewaySection = "passerelles";

function settingsEntries(source: PaletteSource): PaletteEntry[] {
  return source.settings
    .flatMap((group) => group.sections)
    .flatMap((section) => {
      const label = source.label(section.text);
      const entry: PaletteEntry = {
        key: `settings:${section.id}`,
        group: "settings",
        label,
        detail: "",
        mark: { kind: "section", section: section.id },
        statusLabel: null,
        note: null,
        command: { kind: "settings", section: section.id },
      };
      return section.id === gatewaySection
        ? [entry, ...gatewaySettingsEntries(entry, source)]
        : [entry];
    });
}

function gatewaySettingsEntries(
  section: PaletteEntry,
  { gatewayChecks, gatewaySettings, translate }: PaletteSource,
): PaletteEntry[] {
  return gatewayChecks.map((check) => ({
    ...section,
    key: `${section.key}:${check.name}`,
    label: translate("palette.settings.gateway", {
      section: section.label,
      gateway: surfaceOf(check.name, gatewayChecks),
    }),
    detail: (gatewaySettings.get(check.name) ?? []).join(", "),
  }));
}

function surfaceOf(gateway: string, checks: readonly GatewayCheck[]): string {
  return titleParts(gatewayTitle(checks, gateway, gateway)).surface;
}

function currentEntries(source: PaletteSource): PaletteEntry[] {
  const { current, translate } = source;
  if (current === null) {
    return [];
  }
  const command = attachCommand(current.name);
  return [
    ...followEntries(current, source),
    {
      key: "current:copy-terminal",
      group: "current",
      label: translate("palette.action.copyTerminal"),
      detail: command,
      mark: { kind: "terminal" },
      statusLabel: null,
      note: null,
      command: { kind: "copy", text: command },
    },
  ];
}

const followLevelKeys = {
  all: "palette.follow.level.all",
  agreements: "palette.follow.level.agreements",
} as const satisfies Record<FollowLevel, MessageKey>;

function followEntries(
  current: Session,
  { gatewayChecks, translate }: PaletteSource,
): PaletteEntry[] {
  return gatewayRows(gatewayChecks, current.gateways, current.follows)
    .filter((row) => row.ready && !row.bound)
    .flatMap((row) => {
      const { surface, channel } = titleParts(row.title);
      const level = translate(followLevelKeys[row.follow?.level ?? "all"]);
      const details: Record<FollowMode, string> = {
        mirror: channel === "" ? level : `${channel}, ${level}`,
        transfer: translate("palette.follow.transfer.detail"),
      };
      return followModes.map((mode) => ({
        key: `follow:${mode}:${row.name}`,
        group: "current" as const,
        label: translate(`palette.follow.${mode}`, { gateway: surface }),
        detail: details[mode],
        mark: { kind: "gateway" as const, name: row.name },
        statusLabel: null,
        note: null,
        command: { kind: "follow" as const, session: current.name, row, mode },
      }));
    });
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
    .filter((entry) => entry.vendor === current.agent && entry.account !== "")
    .map((entry, index) => ({ entry, fill: accountFillAt(index) }))
    .filter(({ entry }) => entry.account !== current.account)
    .map(({ entry, fill }) => ({
      key: `account:${entry.vendor}:${entry.account}`,
      group: "accounts",
      label: translate("palette.account.continue", { account: accountTitleOf(entry) }),
      detail: quotaDetail(entry, vendorName, translate),
      mark: { kind: "account", initial: accountInitialOf(entry), fill },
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
    mark: null,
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
  gatewayChecks,
  translate,
}: PaletteSource): PaletteEntry[] {
  return sessions.map((session) => {
    const status = sessionStatusOf(badgeOf(session).kind, translate);
    return {
      key: `session:${session.name}`,
      group: "sessions",
      label: titleOf(session),
      detail: sessionDetailOf(session, gatewayChecks, now, translate),
      mark: {
        kind: "project",
        monogram: projectMonogram(projectMarkOf(session.project, projects)),
      },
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

function sessionDetailOf(
  session: Session,
  checks: readonly GatewayCheck[],
  now: number,
  translate: Translate,
): string {
  if (session.gateways.length === 0) {
    return "";
  }
  const gateways = session.gateways.map((name) => surfaceOf(name, checks)).join(", ");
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
    mark: null,
    statusLabel: null,
    note: null,
    command: isSafeReadVerb(verb) ? { kind: "run", verb } : { kind: "usage", verb },
  }));
}

export type PaletteScope = "all" | "actions" | "commands" | "skills" | "issues";

export interface PaletteQuery {
  scope: PaletteScope;
  text: string;
}

export const scopePrefixes = { ">": "commands", "/": "skills", "#": "issues" } as const;

function isScopePrefix(value: string): value is keyof typeof scopePrefixes {
  return Object.hasOwn(scopePrefixes, value);
}

export function paletteQueryOf(typed: string, actionsOnly: boolean): PaletteQuery {
  const prefix = typed.slice(0, 1);
  if (isScopePrefix(prefix)) {
    return { scope: scopePrefixes[prefix], text: typed.slice(1) };
  }
  return { scope: actionsOnly ? "actions" : "all", text: typed };
}

const scopeGroups: Record<PaletteScope, readonly PaletteGroup[]> = {
  all: ["current", "accounts", "actions", "sessions", "settings", "commands", "plugins"],
  actions: ["current", "accounts", "actions"],
  commands: ["commands", "plugins"],
  skills: ["skills"],
  issues: ["issues"],
};

const sessionBlock: readonly PaletteGroup[] = ["current", "accounts"];

interface RankedEntry {
  entry: PaletteEntry;
  score: number | null;
}

export function filterPaletteEntries(
  entries: PaletteEntry[],
  { scope, text }: PaletteQuery,
): PaletteEntry[] {
  const groups = scopeGroups[scope];
  const offered = entries.filter(({ group }) => groups.includes(group));
  const isPrecise = offered.some((entry) => startsAWord(entry, text));
  const ranked = offered.map((entry) => ({
    entry,
    score: isPrecise && !startsAWord(entry, text) ? null : bestScore(text, fieldsOf(entry)),
  }));
  return blocksOf(ranked).flatMap((block) => block.map(({ entry }) => entry));
}

function fieldsOf({ label, detail }: PaletteEntry): string[] {
  return [label, detail];
}

function startsAWord(entry: PaletteEntry, text: string): boolean {
  return fieldsOf(entry).some((field) => startsWords(text, field));
}

function blocksOf(ranked: readonly RankedEntry[]): RankedEntry[][] {
  const isSessionMatched = ranked.some(
    ({ entry, score }) => sessionBlock.includes(entry.group) && score !== null,
  );
  const blocks = new Map<string, RankedEntry[]>();
  for (const item of ranked) {
    const inSessionBlock = sessionBlock.includes(item.entry.group);
    if (item.score === null && !(inSessionBlock && isSessionMatched)) {
      continue;
    }
    const key = inSessionBlock ? "session" : item.entry.group;
    blocks.set(key, [...(blocks.get(key) ?? []), item]);
  }
  return [...blocks.values()]
    .map((block) => ({ block: sortedBlock(block), best: bestOf(block) }))
    .sort((left, right) => right.best - left.best)
    .map(({ block }) => block);
}

function bestOf(block: readonly RankedEntry[]): number {
  return Math.max(...block.map(({ score }) => score ?? 0));
}

function sortedBlock(block: readonly RankedEntry[]): RankedEntry[] {
  return [...block].sort(
    (left, right) =>
      sessionBlock.indexOf(left.entry.group) - sessionBlock.indexOf(right.entry.group) ||
      (right.score ?? 0) - (left.score ?? 0),
  );
}
