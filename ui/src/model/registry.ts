import type { MessageKey } from "../i18n";
import { type AgentTab, agentTabs } from "./agentTabs";
import type { BindingNode, BlockNode } from "./blockTree";
import type { UIBundle } from "./contributions";
import { type IconRef, resolveIcon } from "./icons";
import type { UIProfile } from "./profile";

export interface Route {
  source: "native" | "plugin";
  view: string;
  params: Record<string, string>;
}

export type Text = { kind: null; key: MessageKey } | { kind: string; key: string };

export interface RailEntry {
  id: string;
  text: Text;
  description: Text | null;
  icon: IconRef;
  route: Route;
  footer: boolean;
  hideable: boolean;
  hidden: boolean;
  needsDaemon: boolean;
  user: boolean;
  badge: BindingNode | null;
}

export interface SettingsSection {
  id: string;
  text: Text;
  route: Route;
}

export interface SettingsGroup {
  key: MessageKey;
  sections: SettingsSection[];
}

export const sessionsRoute: Route = { source: "native", view: "sessions", params: {} };

export function settingsRoute(section: string): Route {
  return { source: "native", view: "settings", params: { section } };
}

export function nativeRoute(view: string, params: Record<string, string> = {}): Route {
  return { source: "native", view, params };
}

export function agentRoute(agent: string, tab: AgentTab): Route {
  return nativeRoute("agents", { agent, tab });
}

export function agentTabOf(route: Route): AgentTab {
  return agentTabs.find((tab) => tab === route.params.tab) ?? "profile";
}

export const reviewScopes = ["revue", "changes"] as const;

export type ReviewScope = (typeof reviewScopes)[number];

export const reviewTabs = ["files", "conversation", "checks", "commits"] as const;

export type ReviewTab = (typeof reviewTabs)[number];

export function reviewRoute(scope: ReviewScope, options: { tab?: ReviewTab } = {}): Route {
  const params: Record<string, string> = { scope };
  if (options.tab !== undefined) {
    params.tab = options.tab;
  }
  return nativeRoute("review", params);
}

export function reviewScopeOf(route: Route): ReviewScope {
  return reviewScopes.find((scope) => scope === route.params.scope) ?? "revue";
}

export function reviewTabOf(route: Route): ReviewTab {
  return reviewTabs.find((tab) => tab === route.params.tab) ?? "files";
}

export type SubagentsMode = "salon" | "fil" | "lignee";

export function subagentsRoute(parent: string, focus = "", mode: SubagentsMode = "salon"): Route {
  return { source: "native", view: "subagents", params: { parent, focus, mode } };
}

export function subagentsModeOf(value: string | undefined): SubagentsMode {
  return value === "fil" || value === "lignee" ? value : "salon";
}

function isSessionReview(route: Route): boolean {
  return route.view === "review" && reviewScopeOf(route) === "changes";
}

export function railRouteOf(route: Route): Route {
  return route.source === "native" && (route.view === "subagents" || isSessionReview(route))
    ? sessionsRoute
    : route;
}

export function sameScreen(left: Route, right: Route): boolean {
  return left.source === right.source && left.view === right.view;
}

interface RailDraft extends Omit<RailEntry, "icon" | "hidden"> {
  iconName: string;
  pluginIcons: Record<string, string>;
}

const nativeRail: RailDraft[] = [
  nativeEntry("sessions", "rail.sessions", "message-square-text", {
    hideable: false,
    description: "rail.sessions.description",
  }),
  nativeEntry("review", "rail.review", "git-pull-request", {
    description: "rail.review.description",
  }),
  nativeEntry("fleet", "rail.fleet", "layout-grid", { description: "rail.fleet.description" }),
  nativeEntry("agents", "rail.agents", "bot", { description: "rail.agents.description" }),
  nativeEntry("firstRun", "rail.firstRun", "compass", {
    footer: true,
    needsDaemon: true,
    description: "rail.firstRun.description",
  }),
  nativeEntry("settings", "rail.settings", "settings", {
    footer: true,
    hideable: false,
    description: "rail.settings.description",
  }),
];

function routeOfNativeEntry(view: string): Route {
  if (view === "settings") {
    return settingsRoute("hosts");
  }
  if (view === "review") {
    return reviewRoute("revue");
  }
  return nativeRoute(view);
}

interface NativeOptions {
  footer?: boolean;
  hideable?: boolean;
  needsDaemon?: boolean;
  description?: MessageKey;
}

function nativeEntry(
  view: string,
  key: MessageKey,
  iconName: string,
  options: NativeOptions = {},
): RailDraft {
  return {
    id: `native.${view}`,
    text: { kind: null, key },
    description:
      options.description === undefined ? null : { kind: null, key: options.description },
    iconName,
    pluginIcons: {},
    route: routeOfNativeEntry(view),
    footer: options.footer ?? false,
    hideable: options.hideable ?? true,
    needsDaemon: options.needsDaemon ?? false,
    user: false,
    badge: null,
  };
}

export function buildRail(bundles: UIBundle[], profile: UIProfile): RailEntry[] {
  const drafts = [...nativeRail, ...pluginRail(bundles)];
  const top = ordered(
    drafts.filter((draft) => !draft.footer),
    profile.rail.order,
  );
  const footer = ordered(
    drafts.filter((draft) => draft.footer),
    profile.rail.order,
  );
  return [...top, ...footer].map(({ iconName, pluginIcons, ...entry }) => ({
    ...entry,
    icon: resolveIcon(profile.rail.icons[entry.id] ?? iconName, pluginIcons),
    hidden: entry.hideable && profile.rail.hidden.includes(entry.id),
  }));
}

export function shownRail(entries: RailEntry[]): RailEntry[] {
  return entries.filter((entry) => !entry.hidden);
}

export function isContributedAfterNative(entries: readonly RailEntry[], index: number): boolean {
  const before = entries[index - 1];
  return (
    before?.route.source === "native" &&
    entries.slice(index).every((entry) => entry.route.source === "plugin")
  );
}

export function viewTextOf(bundles: UIBundle[], view: string): Text | null {
  for (const bundle of bundles) {
    const found = bundle.declaration.views.find((item) => item.id === view);
    if (found !== undefined) {
      return { kind: bundle.kind, key: found.title };
    }
  }
  return null;
}

export interface ContributedScreen {
  kind: string;
  root: BlockNode | null;
}

export function viewScreenOf(bundles: UIBundle[], view: string): ContributedScreen | null {
  for (const bundle of bundles) {
    const found = bundle.declaration.views.find((item) => item.id === view);
    if (found !== undefined) {
      return { kind: bundle.kind, root: found.root };
    }
  }
  return null;
}

export interface ContributedSettingsScreen extends ContributedScreen {
  settings: string[];
}

export function settingsScreenOf(
  bundles: UIBundle[],
  page: string,
): ContributedSettingsScreen | null {
  for (const bundle of bundles) {
    const found = bundle.declaration.settings.find((item) => item.id === page);
    if (found !== undefined) {
      return { kind: bundle.kind, root: found.root, settings: found.settings };
    }
  }
  return null;
}

export interface GatewaySettings extends ContributedSettingsScreen {
  route: Route;
}

export function gatewaySettingsOf(bundles: UIBundle[], kind: string): GatewaySettings | null {
  const bundle = bundles.find((item) => item.kind === kind);
  const page = bundle?.declaration.settings[0];
  if (bundle === undefined || page === undefined) {
    return null;
  }
  return { kind, root: page.root, settings: page.settings, route: settingsRoute(page.id) };
}

function pluginRail(bundles: UIBundle[]): RailDraft[] {
  return bundles
    .flatMap((bundle) =>
      bundle.declaration.rail.map((entry) => ({
        order: entry.order,
        draft: {
          id: entry.id,
          text: { kind: bundle.kind, key: entry.label },
          description: entry.description ? { kind: bundle.kind, key: entry.description } : null,
          iconName: entry.icon,
          pluginIcons: bundle.icons,
          route: { source: "plugin" as const, view: entry.opens, params: {} },
          footer: false,
          hideable: true,
          needsDaemon: false,
          user: bundle.origin === "user",
          badge: entry.badge?.bind ?? null,
        },
      })),
    )
    .sort((left, right) => left.order - right.order)
    .map((item) => item.draft);
}

function ordered(drafts: RailDraft[], order: string[]): RailDraft[] {
  const rank = (id: string) => {
    const index = order.indexOf(id);
    return index === -1 ? order.length : index;
  };
  return drafts
    .map((draft, index) => ({ draft, index }))
    .sort((left, right) => rank(left.draft.id) - rank(right.draft.id) || left.index - right.index)
    .map((item) => item.draft);
}

const nativeSettingGroups = [
  {
    key: "settings.group.application",
    ids: ["general", "notifications", "appearance", "conversation", "shortcuts"],
  },
  {
    key: "settings.group.agents",
    ids: ["agents", "providers", "models", "skills", "mcp", "memory", "components"],
  },
  {
    key: "settings.group.execution",
    ids: ["approvals", "hosts", "worktrees", "surfaces", "schedules"],
  },
  {
    key: "settings.group.connections",
    ids: ["passerelles", "bots", "editors", "forges", "drives", "mails", "secrets"],
  },
  {
    key: "settings.group.sharing",
    ids: ["connections", "organisation", "project-sharing", "privacy", "plans", "pc-access"],
  },
  {
    key: "settings.group.administration",
    ids: ["super-admin"],
  },
  {
    key: "settings.group.system",
    ids: ["daemon", "diagnostic", "storage", "about"],
  },
] as const satisfies readonly { key: MessageKey; ids: readonly string[] }[];

export type NativeSettingId = (typeof nativeSettingGroups)[number]["ids"][number];

export function isNativeSettingId(id: string): id is NativeSettingId {
  return nativeSettingGroups.some((group) => (group.ids as readonly string[]).includes(id));
}

export function buildSettings(bundles: UIBundle[]): SettingsGroup[] {
  const groups: SettingsGroup[] = nativeSettingGroups.map((group) => ({
    key: group.key,
    sections: group.ids.map(native),
  }));
  const pages = bundles
    .flatMap((bundle) =>
      bundle.declaration.settings.map((page) => ({
        order: page.order,
        section: {
          id: page.id,
          text: { kind: bundle.kind, key: page.title },
          route: settingsRoute(page.id),
        },
      })),
    )
    .sort((left, right) => left.order - right.order)
    .map((item) => item.section);
  if (pages.length > 0) {
    groups.push({ key: "settings.group.plugins", sections: pages });
  }
  return groups;
}

function native(id: string): SettingsSection {
  return {
    id,
    text: { kind: null, key: `settings.nav.${id}` as MessageKey },
    route: settingsRoute(id),
  };
}
