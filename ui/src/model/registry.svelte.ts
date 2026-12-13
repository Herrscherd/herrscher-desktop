import { type Failure, runCommand } from "../daemon";
import type { Locale } from "../i18n/context";
import { parseCatalogs } from "../i18n/plugin";
import type { BlockNode } from "./blockTree";
import { parseContributions, type UIBundle, type UIObject } from "./contributions";
import { listing, reading } from "./listing";
import {
  defaultProfile,
  readProfile,
  serializeProfile,
  type UIProfile,
  withHidden,
  withIcon,
  withTheme,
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
  type ContributedNotice,
  type ContributedObjectPanel,
  type ContributedStatus,
  type ContributedWidget,
  menuNodesOf,
  noticeCategoriesOf,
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
  #writable = $state(false);
  #loaded = $state(false);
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

  get widgets(): ContributedWidget[] {
    return widgetsOf(this.#bundles, this.#translate);
  }

  panelsFor(object: UIObject): ContributedObjectPanel[] {
    return panelsOf(this.#bundles, object, this.#translate);
  }

  menusFor(object: UIObject): BlockNode[] {
    return menuNodesOf(this.#bundles, object);
  }

  get notices(): ContributedNotice[] {
    return noticeCategoriesOf(this.#bundles, this.#translate);
  }

  get theme(): ThemeChoice {
    return this.#profile.theme;
  }

  get saveFailure(): Failure | null {
    return this.#saveFailure;
  }

  get persistent(): boolean {
    return this.#writable;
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
      this.#writable = prefs.value.writable;
    }
    this.#loaded = contributions.ok && prefs.ok;
  }

  setTheme(theme: ThemeChoice): Promise<void> {
    return this.#update((profile) => withTheme(profile, theme));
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

  async #update(change: (profile: UIProfile) => UIProfile): Promise<void> {
    this.#profile = change(this.#profile);
    if (!this.#writable) {
      return;
    }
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
