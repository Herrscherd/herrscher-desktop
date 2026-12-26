import type { Failure } from "../daemon";
import type { Locale } from "../i18n/context";
import { parseCatalogs } from "../i18n/plugin";
import type { NoticeSound } from "../lib/noticeSound";
import { callOf, list, read, sendCall } from "../verbs/call";
import { uiPrefsReset, uiPrefsSet } from "../verbs/catalog";
import { family, flag } from "../verbs/declare";
import { canMoveEntry, moveEntry, orderBy, visibleIn } from "./arrangement";
import type { BlockNode } from "./blockTree";
import { brandMarkOf } from "./brandMark";
import { parseContributions, type UIBundle, type UIObject } from "./contributions";
import { failureDetail } from "./failure";
import type { Listing } from "./listing";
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
  withNoticeSound,
  withRailOrder,
  withShortcut,
  withTheme,
  withTurnsOnlyWhenAway,
  withWidgetHidden,
  withWidgetOrder,
} from "./profile";
import {
  type ApplyResult,
  absentRevision,
  applyWithRevision,
  isRevision,
  parseRevisionRead,
  type Snapshot,
  type WriteResult,
} from "./profileSync";
import {
  buildRail,
  buildSettings,
  type ContributedScreen,
  type ContributedSettingsScreen,
  type GatewaySettings,
  gatewaySettingsOf,
  type Route,
  railRouteOf,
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
import { listUserApps, markUserBundles, servedUserKinds } from "./userApps";
import type { ZoomAction, ZoomLevel } from "./zoom";
import { ZoomPreference } from "./zoomPreference.svelte";

function isResettable(snapshot: Snapshot): boolean {
  return snapshot.issue === "corrupt" || snapshot.issue === "tooLarge";
}

export interface SaveNotice {
  lead: string;
  detail: string;
}

const ui = family("ui", { json: true });
const uiContributionsVerb = ui.read("contributions", parseContributions);
const uiCatalogVerb = ui.read("catalog", parseCatalogs);
const uiPrefsGetVerb = family("ui prefs").read("get", parseRevisionRead, {
  json: true,
  params: { revision: flag() },
});

export class Registry {
  readonly #locale: Locale;
  readonly #zoom: ZoomPreference;
  #queue: Promise<void> = Promise.resolve();
  #bundles = $state<UIBundle[]>([]);
  #profile = $state<UIProfile>(defaultProfile);
  #read = $state<PrefsRead>({ kind: "pending" });
  #loaded = $state(false);
  #issue = $state<ProfileIssue | null>(null);
  #ignoredShortcuts = $state<string[]>([]);
  #refused = $state(false);
  #conflict = $state(false);
  #route = $state<Route>(sessionsRoute);
  #saveFailure = $state<Failure | null>(null);

  readonly #translate = (kind: string, key: string): string => this.#locale.tp(kind, key);

  readonly rail = $derived(buildRail(this.#bundles, this.#profile));
  readonly settings = $derived(buildSettings(this.#bundles));

  constructor(
    locale: Locale,
    zoom: ZoomPreference = new ZoomPreference(null, () => Promise.resolve(true)),
  ) {
    this.#locale = locale;
    this.#zoom = zoom;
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

  get turnsOnlyWhenAway(): boolean {
    return this.#profile.turnsOnlyWhenAway;
  }

  get noticeSound(): NoticeSound {
    return this.#profile.noticeSound;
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

  get ignoredShortcuts(): string[] {
    return this.#ignoredShortcuts;
  }

  get profileRefused(): boolean {
    return this.#refused;
  }

  get saveFailure(): Failure | null {
    return this.#saveFailure;
  }

  get saveNotice(): SaveNotice | null {
    if (this.#saveFailure === null) {
      return null;
    }
    return {
      lead: this.#locale.t("profile.saveFailed"),
      detail: failureDetail(this.#saveFailure, this.#locale.t),
    };
  }

  dismissSaveNotice(): void {
    this.#saveFailure = null;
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

  isRailActive(route: Route): boolean {
    return sameScreen(route, railRouteOf(this.#route));
  }

  open(route: Route) {
    this.#route = route;
  }

  async load(): Promise<void> {
    this.#read = { kind: "pending" };
    const daemonReads = Promise.all([this.#readBundles(), this.#readState()]);
    const [[contributions, prefs]] = await Promise.all([daemonReads, this.#loadCatalogs()]);
    if (contributions.ok) {
      this.#bundles = contributions.items;
    }
    if (prefs === null) {
      this.#issue = null;
      this.#ignoredShortcuts = [];
      this.#read = { kind: "failed" };
    } else {
      this.#adopt(prefs);
    }
    this.#loaded = contributions.ok && prefs !== null;
  }

  refreshApps(): Promise<void> {
    return this.#enqueue(async () => {
      const bundles = await this.#readBundles();
      if (bundles.ok) {
        this.#bundles = bundles.items;
      }
    });
  }

  refresh(): Promise<void> {
    return this.#enqueue(async () => {
      const fresh = await this.#readState();
      if (fresh !== null) {
        this.#adopt(fresh);
      }
    });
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

  get zoom(): ZoomLevel {
    return this.#zoom.level;
  }

  get zoomRefused(): boolean {
    return this.#zoom.refused;
  }

  changeZoom(action: ZoomAction): Promise<void> {
    return this.#zoom.change(action);
  }

  get profileConflict(): boolean {
    return this.#conflict;
  }

  resetProfile(): Promise<void> {
    return this.#enqueue(async () => {
      const revision = this.#revisionOf();
      if (this.profileStatus !== "readonly" || revision === null) {
        return;
      }
      const result = await applyWithRevision(
        this.#snapshot(revision),
        () => defaultProfile,
        (_profile, known) => this.#reset(known),
        () => this.#readState(),
        isResettable,
      );
      await this.#settle(result);
    });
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

  gatewaySettings(kind: string): GatewaySettings | null {
    return gatewaySettingsOf(this.#bundles, kind);
  }

  brandMark(kind: string): string | null {
    return brandMarkOf(this.#bundles, kind);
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

  #railGroup(footer: boolean): string[] {
    return this.rail.filter((item) => item.footer === footer).map((item) => item.id);
  }

  canMoveRail(id: string, delta: number): boolean {
    const entry = this.rail.find((item) => item.id === id);
    return entry !== undefined && canMoveEntry(this.#railGroup(entry.footer), id, delta);
  }

  moveRail(id: string, delta: number): Promise<void> {
    const entry = this.rail.find((item) => item.id === id);
    if (entry === undefined) {
      return Promise.resolve();
    }
    const moved = moveEntry(this.#railGroup(entry.footer), id, delta);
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

  setTurnsOnlyWhenAway(on: boolean): Promise<void> {
    return this.#update((profile) => withTurnsOnlyWhenAway(profile, on));
  }

  setNoticeSound(sound: NoticeSound): Promise<void> {
    return this.#update((profile) => withNoticeSound(profile, sound));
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

  #update(change: (profile: UIProfile) => UIProfile): Promise<void> {
    return this.#enqueue(async () => {
      const revision = this.#revisionOf();
      if (!this.persistent || revision === null) {
        return;
      }
      const result = await applyWithRevision(
        this.#snapshot(revision),
        change,
        (next, known) => this.#write(next, known),
        () => this.#readState(),
      );
      await this.#settle(result);
    });
  }

  #enqueue(task: () => Promise<void>): Promise<void> {
    const run = this.#queue.then(task);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  #revisionOf(): string | null {
    return this.#read.kind === "read" ? this.#read.revision : null;
  }

  #snapshot(revision: string): Snapshot {
    return {
      revision,
      profile: this.#profile,
      writable: this.persistent,
      issue: this.#issue,
      ignoredShortcuts: this.#ignoredShortcuts,
    };
  }

  #adopt(state: Snapshot): void {
    this.#profile = state.profile;
    this.#issue = state.issue;
    this.#ignoredShortcuts = state.ignoredShortcuts;
    this.#read = { kind: "read", writable: state.writable, revision: state.revision };
  }

  async #readBundles(): Promise<Listing<UIBundle>> {
    const language = this.#locale.language;
    const [contributions, apps] = await Promise.all([
      list(uiContributionsVerb, {}, language),
      listUserApps(language),
    ]);
    if (!contributions.ok) {
      return contributions;
    }
    const userKinds = apps.ok ? servedUserKinds(apps.value) : [];
    return { ok: true, items: markUserBundles(contributions.items, userKinds) };
  }

  async #readState(): Promise<Snapshot | null> {
    const revisioned = await read(uiPrefsGetVerb, { revision: true }, this.#locale.language);
    if (!revisioned.ok) {
      return null;
    }
    const { revision, profileText } = revisioned.value;
    if (profileText === null) {
      return {
        revision,
        profile: defaultProfile,
        writable: false,
        issue: "corrupt",
        ignoredShortcuts: [],
      };
    }
    return { revision, ...readProfile(profileText) };
  }

  async #write(next: UIProfile, known: string): Promise<WriteResult> {
    if (!fitsProfile(next)) {
      this.#refused = true;
      return { kind: "oversized" };
    }
    this.#refused = false;
    const outcome = await sendCall(
      callOf(uiPrefsSet, { profile: serializeProfile(next), "if-revision": known }),
      this.#locale.language,
    );
    if (!outcome.ok) {
      this.#saveFailure = outcome.failure;
      return { kind: "failed" };
    }
    if (outcome.reply.kind === "refused") {
      return { kind: "refused", reason: outcome.reply.reason };
    }
    const saved = outcome.reply.text.trim();
    if (!isRevision(saved)) {
      this.#saveFailure = { code: "reply_unreadable", detail: "ui prefs set" };
      return { kind: "failed" };
    }
    return { kind: "saved", revision: saved };
  }

  async #reset(known: string): Promise<WriteResult> {
    const outcome = await sendCall(
      callOf(uiPrefsReset, { "if-revision": known }),
      this.#locale.language,
    );
    if (!outcome.ok) {
      this.#saveFailure = outcome.failure;
      return { kind: "failed" };
    }
    if (outcome.reply.kind === "refused") {
      return { kind: "refused", reason: outcome.reply.reason };
    }
    return { kind: "saved", revision: absentRevision };
  }

  async #settle(result: ApplyResult): Promise<void> {
    switch (result.kind) {
      case "saved":
        this.#adopt(result.snapshot);
        this.#refused = false;
        this.#saveFailure = null;
        this.#conflict = false;
        return;
      case "refused":
        this.#saveFailure = { code: "command_refused", detail: result.reason };
        return;
      case "oversized":
        return;
      case "readonly":
        this.#adopt(result.snapshot);
        this.#conflict = result.snapshot.writable;
        return;
      case "conflict":
        this.#adopt(result.snapshot);
        this.#conflict = true;
        return;
      case "failed":
        this.#saveFailure ??= { code: "reply_unreadable", detail: "ui prefs" };
        return;
    }
  }

  async #loadCatalogs(): Promise<void> {
    const language = this.#locale.language;
    const catalogs = await read(uiCatalogVerb, {}, language);
    if (catalogs.ok) {
      this.#locale.catalogs.replace(catalogs.value);
    }
  }
}
