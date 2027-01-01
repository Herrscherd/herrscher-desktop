import { joinedClauses, type Language, type Translate } from "../i18n";
import { list, type PluginCall, pluginCall, pluginRead } from "../verbs/call";
import { type DaemonVerb, loadDaemonVerbs, verbAt } from "./commands";
import { loadDeviceListing } from "./creation";
import { gatewayListCall, gatewayPaths } from "./gatewayPaths";
import type { GatewayCheck } from "./gateways";
import { oneOf } from "./health";
import type { HealthSource } from "./health.svelte";
import type { Reading } from "./listing";
import type { DeviceListing } from "./privacy";
import { type ProjectRow, projectListVerb } from "./projects";
import { decodeJson, isRow, parseAll, type Row, text, textList } from "./wire";

export type GatewayCapability = keyof typeof gatewayPaths;

export const askChoices = ["everywhere", "active", "app"] as const;
export type AskChoice = (typeof askChoices)[number];

export const placeFlows = ["messages", "approvals", "turns"] as const;
export type PlaceFlow = (typeof placeFlows)[number];

export interface GatewayPlace extends Record<PlaceFlow, boolean> {
  project: string;
  place: string;
}

export interface GatewayToken {
  hint: string;
  store: string;
}

export interface GatewayChat {
  id: string;
  title: string;
  shared: boolean;
}

export interface GatewayFacts {
  name: string;
  displayName: string;
  enabled: boolean | null;
  identity: string;
  places: GatewayPlace[] | null;
  chats: GatewayChat[] | null;
  receives: string[] | null;
  token: GatewayToken | null;
}

export interface ListedGateway extends GatewayCheck {
  facts: GatewayFacts | null;
}

export interface GatewayDefaults {
  surfaces: string[] | null;
  ask: AskChoice | null;
}

export interface DeviceAccess {
  enabled: boolean | null;
  network: string;
  address: string;
}

export interface InstallableGateway {
  name: string;
  displayName: string;
  summary: string;
  module: string;
  mark: string | null;
}

export interface GatewayList {
  defaults: GatewayDefaults;
  gateways: GatewayFacts[];
  access: DeviceAccess | null;
  installable: InstallableGateway[];
}

export interface GatewayBoard {
  announced: ReadonlySet<GatewayCapability>;
  defaults: GatewayDefaults;
  gateways: ListedGateway[];
  access: DeviceAccess | null;
  installable: InstallableGateway[];
  phones: Reading<number>;
  projects: ProjectRow[];
}

const unknownDefaults: GatewayDefaults = { surfaces: null, ask: null };
const nothingListed: GatewayList = {
  defaults: unknownDefaults,
  gateways: [],
  access: null,
  installable: [],
};

function optionalFlag(row: Row, key: string): boolean | null {
  const value = row[key];
  return typeof value === "boolean" ? value : null;
}

function optionalTexts(row: Row, key: string): string[] | null {
  return Array.isArray(row[key]) ? textList(row, key) : null;
}

function placeOf(row: Row): GatewayPlace | null {
  const project = text(row, "project");
  return project === ""
    ? null
    : {
        project,
        place: text(row, "place"),
        messages: row.messages === true,
        approvals: row.approvals === true,
        turns: row.turns === true,
      };
}

function chatOf(row: Row): GatewayChat | null {
  const id = text(row, "id");
  return id === "" ? null : { id, title: text(row, "title"), shared: row.shared === true };
}

const shortIdEdge = 2;

function shortId(id: string): string {
  return id.length <= 2 * shortIdEdge + 1
    ? id
    : `${id.slice(0, shortIdEdge)}…${id.slice(-shortIdEdge)}`;
}

export function chatText({ id, title, shared }: GatewayChat, t: Translate): string {
  if (shared) {
    return joinedClauses([title || id, t("gateways.chats.group")], t);
  }
  return title === "" ? id : joinedClauses([title, shortId(id)], t);
}

const partialHint = /^[^…]{0,4}…$/;
const hiddenHint = "…";

function safeHint(hint: string): string {
  return hint === "" || partialHint.test(hint) ? hint : hiddenHint;
}

function tokenOf(row: Row): GatewayToken | null {
  return isRow(row.token)
    ? { hint: safeHint(text(row.token, "hint")), store: text(row.token, "store") }
    : null;
}

function factsOf(row: Row): GatewayFacts | null {
  const name = text(row, "name");
  const places = row.places === undefined ? null : parseAll(row.places, placeOf);
  const chats = row.chats === undefined ? null : parseAll(row.chats, chatOf);
  if (
    name === "" ||
    (row.places !== undefined && places === null) ||
    (row.chats !== undefined && chats === null)
  ) {
    return null;
  }
  return {
    name,
    displayName: text(row, "displayName"),
    enabled: optionalFlag(row, "enabled"),
    identity: text(row, "identity"),
    places,
    chats,
    receives: optionalTexts(row, "receives"),
    token: tokenOf(row),
  };
}

function installableOf(row: Row): InstallableGateway | null {
  const name = text(row, "name");
  const module = text(row, "module");
  return name === "" || module === ""
    ? null
    : {
        name,
        module,
        displayName: text(row, "displayName") || name,
        summary: text(row, "summary"),
        mark: text(row, "mark") || null,
      };
}

function defaultsOf(value: unknown): GatewayDefaults {
  return isRow(value)
    ? { surfaces: optionalTexts(value, "surfaces"), ask: oneOf(text(value, "ask"), askChoices) }
    : unknownDefaults;
}

function accessOf(value: unknown): DeviceAccess | null {
  return isRow(value)
    ? {
        enabled: optionalFlag(value, "enabled"),
        network: text(value, "network"),
        address: text(value, "address"),
      }
    : null;
}

export function parseGatewayList(json: string): GatewayList | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const gateways = parseAll(decoded.gateways, factsOf);
  const installable =
    decoded.installable === undefined ? [] : parseAll(decoded.installable, installableOf);
  return gateways === null || installable === null
    ? null
    : {
        gateways,
        installable,
        defaults: defaultsOf(decoded.defaults),
        access: accessOf(decoded.access),
      };
}

export function announcedGatewayVerbs(
  verbs: readonly DaemonVerb[],
): ReadonlySet<GatewayCapability> {
  const capabilities = Object.keys(gatewayPaths) as GatewayCapability[];
  return new Set(
    capabilities.filter((capability) => verbAt(verbs, gatewayPaths[capability]) !== null),
  );
}

export function mergeGateways(
  checks: readonly GatewayCheck[],
  listed: readonly GatewayFacts[],
): ListedGateway[] {
  const checked = checks.map((check) => ({
    ...check,
    facts: listed.find((facts) => facts.name === check.name) ?? null,
  }));
  const unchecked = listed
    .filter((facts) => !checks.some((check) => check.name === facts.name))
    .map((facts) => ({
      name: facts.name,
      displayName: facts.displayName,
      state: "off" as const,
      account: "",
      detail: null,
      facts,
    }));
  return [...checked, ...unchecked];
}

export function gatewayEnabled(gateway: ListedGateway): boolean {
  return gateway.facts?.enabled ?? gateway.state !== "off";
}

export function gatewayIdentity(gateway: ListedGateway): string {
  return gateway.facts?.identity || gateway.account;
}

function phonesIn(listing: Reading<DeviceListing>): Reading<number> {
  return listing.ok
    ? {
        ok: true,
        value: listing.value.devices.filter(
          (device) => device.platform === "phone" && device.status === "active",
        ).length,
      }
    : listing;
}

export async function loadGatewayBoard(
  health: Pick<HealthSource, "readGatewayChecks">,
  language: Language,
): Promise<Reading<GatewayBoard>> {
  const [checks, verbs, devices, projects] = await Promise.all([
    health.readGatewayChecks(language),
    loadDaemonVerbs(language),
    loadDeviceListing(language),
    list(projectListVerb, {}, language),
  ]);
  if (!checks.ok) {
    return checks;
  }
  if (!verbs.ok) {
    return verbs;
  }
  const announced = announcedGatewayVerbs(verbs.items);
  const listed: Reading<GatewayList> = announced.has("list")
    ? await pluginRead(gatewayListCall, language, parseGatewayList)
    : { ok: true, value: nothingListed };
  return listed.ok
    ? {
        ok: true,
        value: {
          ...listed.value,
          announced,
          gateways: mergeGateways(checks.value, listed.value.gateways),
          phones: phonesIn(devices),
          projects: projects.ok ? projects.items : [],
        },
      }
    : listed;
}

export function sameSurfaces(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((name) => right.includes(name));
}

export function surfaceSets(
  names: readonly string[],
  current: readonly string[] | null,
): string[][] {
  const sets = [[], ...names.map((name) => [name]), ...(names.length > 1 ? [[...names]] : [])];
  return current === null || sets.some((set) => sameSurfaces(set, current))
    ? sets
    : [...sets, [...current]];
}

function switched(on: boolean): string {
  return on ? "on" : "off";
}

export function surfacesCall(surfaces: readonly string[]): PluginCall {
  return pluginCall(gatewayPaths.defaults, { surfaces: surfaces.join(",") || "app" }, false);
}

export function askCall(ask: AskChoice): PluginCall {
  return pluginCall(gatewayPaths.defaults, { ask }, false);
}

export function gatewayEnabledCall(name: string, enabled: boolean): PluginCall {
  return pluginCall(gatewayPaths.set, { name, enabled: switched(enabled) }, false);
}

export function placeFlowCall(
  gateway: string,
  project: string,
  flow: PlaceFlow,
  on: boolean,
): PluginCall {
  return pluginCall(gatewayPaths.place, { gateway, project, [flow]: switched(on) }, false);
}

export function allowChatCall(gateway: string, chat: string): PluginCall {
  return pluginCall(gatewayPaths.allow, { gateway, chat }, false);
}

export function deviceAccessCall(enabled: boolean): PluginCall {
  return pluginCall(gatewayPaths.access, { enabled: switched(enabled) }, false);
}
