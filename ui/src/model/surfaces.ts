import { callOf, type VerbCall } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import { decodeJson, isRow, positiveNumber, type Row, text, textList } from "./wire";

export const driveModes = ["ask", "always", "never"] as const;
export type DriveMode = (typeof driveModes)[number];

export interface BrowserEngine {
  id: string;
  name: string;
}

export interface BrowserSurface {
  engine: string | null;
  engines: BrowserEngine[];
  drive: DriveMode | null;
  domains: string[];
  captures: boolean | null;
}

export interface TerminalSurface {
  shell: string | null;
  shells: string[];
  agentTabs: boolean | null;
  backgroundAfterSeconds: number | null;
}

export interface SurfaceSettings {
  browser: BrowserSurface;
  terminal: TerminalSurface;
}

export type SurfaceChange =
  | { field: "engine"; value: string }
  | { field: "drive"; value: DriveMode }
  | { field: "captures"; value: boolean }
  | { field: "shell"; value: string }
  | { field: "agentTabs"; value: boolean }
  | { field: "backgroundAfter"; value: number };

export type PatternRefusal = "empty" | "known";

function engineList(value: unknown): BrowserEngine[] {
  return Array.isArray(value)
    ? value.flatMap((item) => {
        if (!isRow(item)) {
          return [];
        }
        const id = text(item, "id");
        return id === "" ? [] : [{ id, name: text(item, "name") || id }];
      })
    : [];
}

function optionalText(row: Row, key: string): string | null {
  const value = text(row, key);
  return value === "" ? null : value;
}

function optionalBoolean(row: Row, key: string): boolean | null {
  const value = row[key];
  return typeof value === "boolean" ? value : null;
}

function parseBrowser(row: Row): BrowserSurface {
  return {
    engine: optionalText(row, "engine"),
    engines: engineList(row.engines),
    drive: oneOf(text(row, "drive"), driveModes),
    domains: textList(row, "domains"),
    captures: optionalBoolean(row, "captures"),
  };
}

function parseTerminal(row: Row): TerminalSurface {
  const longCommand = isRow(row.longcommand) ? row.longcommand : {};
  const backgroundAfter = positiveNumber(longCommand, "backgroundafterseconds");
  return {
    shell: optionalText(row, "shell"),
    shells: textList(row, "shells"),
    agentTabs: optionalBoolean(row, "agenttabs"),
    backgroundAfterSeconds:
      typeof longCommand.backgroundafterseconds === "number" ? backgroundAfter : null,
  };
}

export function parseSurfaceSettings(json: string): SurfaceSettings | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  return {
    browser: parseBrowser(isRow(decoded.browser) ? decoded.browser : {}),
    terminal: parseTerminal(isRow(decoded.terminal) ? decoded.terminal : {}),
  };
}

const surfaceFamily = family("surface");
const domainFamily = family("surface domain");

export const surfaceSettingsVerb = surfaceFamily.read("settings", parseSurfaceSettings, {
  json: true,
});

const surfaceSetVerb = surfaceFamily.act("set", {
  params: {
    engine: textParam(),
    drive: textParam(),
    captures: textParam(),
    shell: textParam(),
    "agent-tabs": textParam(),
    "background-after": textParam(),
  },
});

const domainAddVerb = domainFamily.act("add", { params: { pattern: textParam(true) } });
const domainRemoveVerb = domainFamily.act("remove", { params: { pattern: textParam(true) } });

export function surfaceSetCall(change: SurfaceChange): VerbCall {
  if (change.field === "engine") {
    return callOf(surfaceSetVerb, { engine: change.value });
  }
  if (change.field === "drive") {
    return callOf(surfaceSetVerb, { drive: change.value });
  }
  if (change.field === "captures") {
    return callOf(surfaceSetVerb, { captures: String(change.value) });
  }
  if (change.field === "shell") {
    return callOf(surfaceSetVerb, { shell: change.value });
  }
  if (change.field === "agentTabs") {
    return callOf(surfaceSetVerb, { "agent-tabs": String(change.value) });
  }
  return callOf(surfaceSetVerb, { "background-after": String(change.value) });
}

export function domainAddCall(pattern: string): VerbCall {
  return callOf(domainAddVerb, { pattern });
}

export function domainRemoveCall(pattern: string): VerbCall {
  return callOf(domainRemoveVerb, { pattern });
}

export function patternRefusal(pattern: string, domains: readonly string[]): PatternRefusal | null {
  const trimmed = pattern.trim();
  if (trimmed === "") {
    return "empty";
  }
  return domains.includes(trimmed) ? "known" : null;
}
