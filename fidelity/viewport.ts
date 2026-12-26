import type { ScreenGate } from "./diff.ts";

export interface Viewport {
  width: number;
  height: number;
}

export interface Screen extends ScreenGate {
  name: string;
  maquette: string;
  route: string;
  ready: string[];
  maquetteReady?: string;
  readFromStart?: string;
  viewport?: Viewport;
  note?: string;
}

export interface BoxPair {
  inner: string;
  outer: string;
  margin?: number;
  toBottom?: true;
}

export interface HeightLimit {
  fid: string;
  px: number;
}

export interface BoxCheck {
  name: string;
  route: string;
  ready: string;
  inside: BoxPair[];
  untruncated: string[];
  apart?: string[];
  oneLine: string[];
  maxHeight?: HeightLimit[];
}

export interface Config {
  viewport: Viewport;
  screens: Screen[];
  boxChecks: BoxCheck[];
}

const viewportKeys = ["width", "height"];

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function parseViewport(value: unknown, owner: string): Viewport {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${owner} : viewport doit être un objet { width, height }`);
  }
  const unknownKeys = Object.keys(value).filter((key) => !viewportKeys.includes(key));
  if (unknownKeys.length > 0) {
    throw new Error(`${owner} : clé inconnue dans viewport : ${unknownKeys.join(", ")}`);
  }
  const { width, height } = value as Record<string, unknown>;
  if (!isPositiveInteger(width) || !isPositiveInteger(height)) {
    throw new Error(`${owner} : width et height doivent être des entiers strictement positifs`);
  }
  return { width, height };
}

export function viewportOf(screen: { viewport?: Viewport }, fallback: Viewport): Viewport {
  return screen.viewport ?? fallback;
}

export function screensNamed(screens: Screen[], filter: string): Screen[] {
  const names = filter
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
  if (names.length === 0) {
    return screens;
  }
  const selected = screens.filter((screen) => names.includes(screen.name));
  const unknown = names.filter((name) => !screens.some((screen) => screen.name === name));
  if (unknown.length > 0) {
    throw new Error(`écran inconnu : ${unknown.join(", ")}`);
  }
  return selected;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const screenStatuses: readonly string[] = ["conforme", "en-cours"];

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isNonEmptyText(value: unknown): value is string {
  return isText(value) && value.trim() !== "";
}

function isScreenStatus(value: unknown): value is Screen["status"] {
  return typeof value === "string" && screenStatuses.includes(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function fieldOf<T>(
  screen: Record<string, unknown>,
  owner: string,
  field: string,
  accepts: (value: unknown) => value is T,
  expectation: string,
): T {
  const value = screen[field];
  if (!accepts(value)) {
    throw new Error(`${owner} : ${field} ${expectation}`);
  }
  return value;
}

function isBoxPairs(value: unknown): value is BoxPair[] {
  return (
    Array.isArray(value) &&
    value.every(
      (pair) =>
        isRecord(pair) &&
        isNonEmptyText(pair.inner) &&
        isNonEmptyText(pair.outer) &&
        (pair.margin === undefined || (typeof pair.margin === "number" && pair.margin > 0)) &&
        (pair.toBottom === undefined || pair.toBottom === true),
    )
  );
}

function isHeightLimits(value: unknown): value is HeightLimit[] {
  return (
    Array.isArray(value) &&
    value.every(
      (limit) =>
        isRecord(limit) &&
        isNonEmptyText(limit.fid) &&
        typeof limit.px === "number" &&
        limit.px > 0,
    )
  );
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyText);
}

function isReady(value: unknown): value is string | string[] {
  return isNonEmptyText(value) || (isTextList(value) && value.length > 0);
}

function listed(value: string | string[]): string[] {
  return typeof value === "string" ? [value] : value;
}

function parseBoxCheck(check: Record<string, unknown>, index: number): BoxCheck {
  const label = isNonEmptyText(check.name) ? check.name : `à l'indice ${index}`;
  const owner = `screens.json : contrôle de boîtes ${label}`;
  return {
    name: fieldOf(check, owner, "name", isNonEmptyText, "doit être une chaîne non vide"),
    route: fieldOf(check, owner, "route", isNonEmptyText, "doit être une chaîne non vide"),
    ready: fieldOf(check, owner, "ready", isNonEmptyText, "doit être une chaîne non vide"),
    inside: fieldOf(
      check,
      owner,
      "inside",
      isBoxPairs,
      "doit être une liste de { inner, outer, margin?, toBottom? }",
    ),
    untruncated: fieldOf(
      check,
      owner,
      "untruncated",
      isTextList,
      "doit être une liste de data-fid",
    ),
    oneLine: fieldOf(check, owner, "oneLine", isTextList, "doit être une liste de data-fid"),
    ...(check.apart === undefined
      ? {}
      : { apart: fieldOf(check, owner, "apart", isTextList, "doit être une liste de data-fid") }),
    ...(check.maxHeight === undefined
      ? {}
      : {
          maxHeight: fieldOf(
            check,
            owner,
            "maxHeight",
            isHeightLimits,
            "doit être une liste de { fid, px }",
          ),
        }),
  };
}

function parseScreen(screen: Record<string, unknown>, index: number): Screen {
  const label = isNonEmptyText(screen.name) ? screen.name : `à l'indice ${index}`;
  const owner = `screens.json : écran ${label}`;
  return {
    name: fieldOf(screen, owner, "name", isNonEmptyText, "doit être une chaîne non vide"),
    maquette: fieldOf(screen, owner, "maquette", isNonEmptyText, "doit être une chaîne non vide"),
    route: fieldOf(screen, owner, "route", isNonEmptyText, "doit être une chaîne non vide"),
    ready: listed(
      fieldOf(
        screen,
        owner,
        "ready",
        isReady,
        "doit être un data-fid ou une liste non vide de data-fid",
      ),
    ),
    ...(screen.maquetteReady === undefined
      ? {}
      : {
          maquetteReady: fieldOf(
            screen,
            owner,
            "maquetteReady",
            isNonEmptyText,
            "doit être une chaîne non vide",
          ),
        }),
    ...(screen.readFromStart === undefined
      ? {}
      : {
          readFromStart: fieldOf(
            screen,
            owner,
            "readFromStart",
            isNonEmptyText,
            "doit être une chaîne non vide",
          ),
        }),
    status: fieldOf(
      screen,
      owner,
      "status",
      isScreenStatus,
      `doit valoir ${screenStatuses.join(" ou ")}`,
    ),
    maxPixelsDiffering: fieldOf(
      screen,
      owner,
      "maxPixelsDiffering",
      isCount,
      "doit être un entier positif ou nul",
    ),
    ...(screen.viewport === undefined ? {} : { viewport: parseViewport(screen.viewport, owner) }),
    ...(screen.note === undefined
      ? {}
      : { note: fieldOf(screen, owner, "note", isText, "doit être une chaîne") }),
  };
}

export function loadConfig(text: string): Config {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw)) {
    throw new Error("screens.json : la racine doit être un objet");
  }
  const viewport = parseViewport(raw.viewport, "viewport par défaut");
  if (!Array.isArray(raw.screens)) {
    throw new Error("screens.json : screens doit être une liste");
  }
  const screens = raw.screens.map((screen: unknown, index: number) => {
    if (!isRecord(screen)) {
      throw new Error(`screens.json : l'écran à l'indice ${index} doit être un objet`);
    }
    return parseScreen(screen, index);
  });
  const boxChecks = raw.boxChecks === undefined ? [] : parseBoxChecks(raw.boxChecks);
  return { viewport, screens, boxChecks };
}

function parseBoxChecks(value: unknown): BoxCheck[] {
  if (!Array.isArray(value)) {
    throw new Error("screens.json : boxChecks doit être une liste");
  }
  return value.map((check: unknown, index: number) => {
    if (!isRecord(check)) {
      throw new Error(
        `screens.json : le contrôle de boîtes à l'indice ${index} doit être un objet`,
      );
    }
    return parseBoxCheck(check, index);
  });
}
