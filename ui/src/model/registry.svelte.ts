import { type Failure, runCommand } from "../daemon";
import type { Locale } from "../i18n/context";
import { parseCatalogs } from "../i18n/plugin";
import { moveEntry, orderBy, visibleIn } from "./arrangement";
import type { BlockNode } from "./blockTree";
import { parseContributions, type UIBundle, type UIObject } from "./contributions";
import { listing, reading } from "./listing";
import {
  type Accent,
  canSaveLayout,
  type Density,
  defaultProfile,
  deleteLayout,
  fitsProfile,
  type PrefsRead,
  type ProfileIssue,
  type ProfileStatus,
  profileStatusOf,
  readProfile,
  recallLayout,
  saveLayout,
  serializeProfile,
  type UIProfile,
  withAccent,
  withDensity,
  withHidden,
  withIcon,
  withNoticeMuted,
  withRailOrder,
  withShortcut,
  withTheme,
  withWidgetHidden,
  withWidgetOrder,
} from "./profile";
import {
  buildRail,
  buildSettings,
  type ContributedScreen,
  type ContributedSettingsScreen,
  type Route,
  sameScreen,
  sessionsRoute,
  settingsScreenOf,
  type Text,
  viewScreenOf,
  viewTextOf,
} from "./registry";
import {
  type ContributedAction,
  type ContributedObjectPanel,
  type ContributedStatus,
  type ContributedWidget,
  menuNodesOf,
  paletteNavigationsOf,
  panelsOf,
  statusItemsOf,
  widgetsOf,
} from "./surfaces";
import type { ThemeChoice } from "./theme";

export class Registry {
  readonly #locale: Locale;
  #bundles = $state<UIBundle[]>([]);
  #profile = $state<UIProfile>(defaultProfile);
  #read = $state<PrefsRead>({ kind: "pending" });
  #loaded = $state(false);
  #issue = $state<ProfileIssue | null>(null);
  #refused = $state(false);
  #route = $state<Route>(sessionsRoute);
  #saveFailure = $state<Failure | null>(null);

  readonly #translate = (kind: string, key: string): string => this.#locale.tp(kind, key);

  readonly rail = $derived(buildRail(this.#bundles, this.#profile));
  readonly settings = $derived(buildSettings(this.#bundles));

  constructor(locale: Locale) {
    this.#locale = locale;
  }

  get route(): Route {
    return this.#route;
  }

  get profile(): UIProfile {
    return this.#profile;
  }

  get contributedActions(): ContributedAction[] {
    return paletteNavigationsOf(this.#bundles, this.#translate);
  }

  get statusItems(): ContributedStatus[] {
    return statusItemsOf(this.#bundles, this.#translate);
  }

  get orderedWidgets(): ContributedWidget[] {
    return orderBy(
      widgetsOf(this.#bundles, this.#translate),
      (widget) => widget.key,
      this.#profile.widgets.order,
    );
  }

  get widgets(): ContributedWidget[] {
    return visibleIn(this.orderedWidgets, (widget) => widget.key, this.#profile.widgets.hidden);
  }

  get shortcuts(): Record<string, string> {
    return this.#profile.shortcuts;
  }

  get mutedNotices(): string[] {
    return this.#profile.mutedNotices;
  }

  get layouts(): UIProfile["layouts"] {
    return this.#profile.layouts;
  }

  canSaveLayout(name: string): boolean {
    return canSaveLayout(this.#profile, name);
  }

  panelsFor(object: UIObject): ContributedObjectPanel[] {
    return panelsOf(this.#bundles, object, this.#translate);
  }

  menusFor(object: UIObject): BlockNode[] {
    return menuNodesOf(this.#bundles, object);
  }

  get theme(): ThemeChoice {
    return this.#profile.theme;
  }

  get profileIssue(): ProfileIssue | null {
    return this.#issue;
  }

  get profileRefused(): boolean {
    return this.#refused;
  }

  get saveFailure(): Failure | null {
    return this.#saveFailure;
  }

  get persistent(): boolean {
    return this.profileStatus === "writable";
  }

  get profileStatus(): ProfileStatus {
    return profileStatusOf(this.#read);
  }

  get loaded(): boolean {
    return this.#loaded;
  }

  isRouteActive(route: Route): boolean {
    return sameScreen(route, this.#route);
  }

  open(route: Route) {
    this.#route = route;
  }

  async load(): Promise<void> {
    this.#read = { kind: "pending" };
    const language = this.#locale.language;
    const daemonReads = Promise.all([
      listing(["ui", "contributions", "--json"], language, parseContributions, "ui contributions"),
      reading(["ui", "prefs", "get", "--json"], language, (text) => readProfile(text), "ui prefs"),
    ]);
    const [[contributions, prefs]] = await Promise.all([daemonReads, this.#loadCatalogs()]);
    if (contributions.ok) {
      this.#bundles = contributions.items;
    }
    if (prefs.ok) {
      this.#profile = prefs.value.profile;
      this.#issue = prefs.value.issue;
      this.#read = { kind: "read", writable: prefs.value.writable };
    } else {
      this.#issue = null;
      this.#read = { kind: "failed" };
    }
    this.#loaded = contributions.ok && prefs.ok;
  }

  setTheme(theme: ThemeChoice): Promise<void> {
    return this.#update((profile) => withTheme(profile, theme));
  }

  setDensity(density: Density): Promise<void> {
    return this.#update((profile) => withDensity(profile, density));
  }

  setAccent(accent: Accent): Promise<void> {
    return this.#update((profile) => withAccent(profile, accent));
  }

  async resetProfile(): Promise<void> {
    if (this.#issue === "future" || this.profileStatus !== "readonly") {
      return;
    }
    this.#profile = defaultProfile;
    this.#read = { kind: "read", writable: true };
    this.#issue = null;
    this.#refused = false;
    await this.#persist();
  }

  viewText(view: string): Text | null {
    return viewTextOf(this.#bundles, view);
  }

  viewScreen(view: string): ContributedScreen | null {
    return viewScreenOf(this.#bundles, view);
  }

  settingsScreen(page: string): ContributedSettingsScreen | null {
    return settingsScreenOf(this.#bundles, page);
  }

  setHidden(id: string, hidden: boolean): Promise<void> {
    const entry = this.rail.find((item) => item.id === id);
    if (hidden && entry !== undefined && this.isRouteActive(entry.route)) {
      this.open(sessionsRoute);
    }
    return this.#update((profile) => withHidden(profile, id, hidden));
  }

  setIcon(id: string, icon: string | null): Promise<void> {
    return this.#update((profile) => withIcon(profile, id, icon));
  }

  moveRail(id: string, delta: number): Promise<void> {
    const entry = this.rail.find((item) => item.id === id);
    if (entry === undefined) {
      return Promise.resolve();
    }
    const group = this.rail.filter((item) => item.footer === entry.footer).map((item) => item.id);
    const moved = moveEntry(group, id, delta);
    const order = this.rail.map((item) =>
      item.footer === entry.footer ? (moved.shift() ?? item.id) : item.id,
    );
    return this.#update((profile) => withRailOrder(profile, order));
  }

  setShortcut(id: string, shortcut: string | null): Promise<void> {
    return this.#update((profile) => withShortcut(profile, id, shortcut));
  }

  setNoticeMuted(key: string, muted: boolean): Promise<void> {
    return this.#update((profile) => withNoticeMuted(profile, key, muted));
  }

  setWidgetHidden(key: string, hidden: boolean): Promise<void> {
    return this.#update((profile) => withWidgetHidden(profile, key, hidden));
  }

  moveWidget(key: string, delta: number): Promise<void> {
    const keys = this.orderedWidgets.map((widget) => widget.key);
    return this.#update((profile) => withWidgetOrder(profile, moveEntry(keys, key, delta)));
  }

  saveLayout(name: string): Promise<void> {
    return this.#update((profile) => saveLayout(profile, name));
  }

  deleteLayout(name: string): Promise<void> {
    return this.#update((profile) => deleteLayout(profile, name));
  }

  recallLayout(name: string): Promise<void> {
    return this.#update((profile) => recallLayout(profile, name));
  }

  async #update(change: (profile: UIProfile) => UIProfile): Promise<void> {
    if (!this.persistent) {
      return;
    }
    const next = change(this.#profile);
    if (!fitsProfile(next)) {
      this.#refused = true;
      return;
    }
    this.#refused = false;
    this.#profile = next;
    await this.#persist();
  }

  async #persist(): Promise<void> {
    const outcome = await runCommand(
      ["ui", "prefs", "set", "--profile", serializeProfile(this.#profile)],
      this.#locale.language,
    );
    if (!outcome.ok) {
      this.#saveFailure = outcome.failure;
    } else if (outcome.reply.kind === "refused") {
      this.#saveFailure = { code: "command_refused", detail: outcome.reply.reason };
    } else {
      this.#saveFailure = null;
    }
  }

  async #loadCatalogs(): Promise<void> {
    const language = this.#locale.language;
    const catalogs = await reading(
      ["ui", "catalog", "--json"],
      language,
      parseCatalogs,
      "ui catalog",
    );
    if (catalogs.ok) {
      this.#locale.catalogs.replace(catalogs.value);
    }
  }
}
