import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { family } from "../verbs/declare";
import { cachedListing, type Listing } from "./listing";
import { decodeJson, isRow, type Row } from "./wire";

export interface DaemonParam {
  name: string;
  help: string;
  required: boolean;
  valueRequired: boolean;
}

export interface DaemonVerb {
  path: string[];
  help: string;
  params: DaemonParam[];
  tool: boolean;
}

const readOnlyVerbPaths: string[][] = [["session", "overview"]];

export function parseDaemonVerbs(json: string): DaemonVerb[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const verbs: DaemonVerb[] = [];
  for (const row of decoded) {
    const verb = parseVerb(row);
    if (verb === null) {
      return null;
    }
    verbs.push(verb);
  }
  return verbs;
}

function parseVerb(value: unknown): DaemonVerb | null {
  if (!isRow(value)) {
    return null;
  }
  const path = nonEmptyStrings(value.path);
  const help = optionalString(value, "help");
  const params = parseParams(value.params);
  const tool = optionalBoolean(value, "tool");
  if (path === null || path.length === 0 || help === null || params === null || tool === null) {
    return null;
  }
  return { path, help, params, tool };
}

function parseParams(value: unknown): DaemonParam[] | null {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    return null;
  }
  const params: DaemonParam[] = [];
  for (const item of value) {
    const param = parseParam(item);
    if (param === null) {
      return null;
    }
    params.push(param);
  }
  return params;
}

function parseParam(value: unknown): DaemonParam | null {
  if (!isRow(value)) {
    return null;
  }
  const name = value.Name;
  const help = optionalString(value, "Help");
  const required = requiredBoolean(value, "Required");
  const valueRequired = requiredBoolean(value, "ValueRequired");
  if (typeof name !== "string" || name === "" || help === null) {
    return null;
  }
  if (required === null || valueRequired === null) {
    return null;
  }
  return { name, help, required, valueRequired };
}

function nonEmptyStrings(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string" && item !== "")) {
    return null;
  }
  return value;
}

function optionalString(row: Row, key: string): string | null {
  const value = row[key];
  if (value === undefined) {
    return "";
  }
  return typeof value === "string" ? value : null;
}

function optionalBoolean(row: Row, key: string): boolean | null {
  const value = row[key];
  if (value === undefined) {
    return false;
  }
  return typeof value === "boolean" ? value : null;
}

function requiredBoolean(row: Row, key: string): boolean | null {
  const value = row[key];
  return typeof value === "boolean" ? value : null;
}

export function verbKey(verb: DaemonVerb): string {
  return verb.path.join(" ");
}

export function verbUsage(verb: DaemonVerb): string {
  return [verbKey(verb), ...verb.params.map(paramUsage)].join(" ");
}

function paramUsage(param: DaemonParam): string {
  if (param.required) {
    return `--${param.name} <${param.name}>`;
  }
  if (param.valueRequired) {
    return `[--${param.name} <${param.name}>]`;
  }
  return `[--${param.name}]`;
}

export function isSafeReadVerb(verb: DaemonVerb): boolean {
  return verb.params.length === 0 && readOnlyVerbPaths.some((path) => samePath(path, verb.path));
}

function samePath(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((segment, index) => segment === right[index]);
}

export const loadDaemonVerbs = cachedListing(
  async (language: Language): Promise<Listing<DaemonVerb>> => {
    const reading = await read(daemonVerbsVerb, {}, language);
    return reading.ok ? { ok: true, items: reading.value } : reading;
  },
);

const daemonVerbsVerb = family("commands", { json: true }).read("", parseDaemonVerbs);
