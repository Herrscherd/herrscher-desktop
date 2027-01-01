import { family } from "../verbs/declare";
import { oneOf } from "./health";
import { type SkillOption, skillOptionOf } from "./skills";
import { decodeJson, isRow, type Row, text, textList } from "./wire";

export const ownerKinds = ["me", "project", "org", "person"] as const;
export type OwnerKind = (typeof ownerKinds)[number];

export interface SkillOwner {
  kind: OwnerKind;
  name: string;
}

export const pluginSource = "plugin";

export const provenanceKinds = ["repo", "plugin", "memory"] as const;
export type ProvenanceKind = (typeof provenanceKinds)[number];

export interface SkillProvenance {
  kind: ProvenanceKind;
  name: string;
  ref: string;
}

export interface SkillUse {
  agent: string;
  condition: string;
  inherited: boolean;
}

export interface SkillCopy {
  root: string;
  path: string;
  state: string;
  host: string;
}

export const signHues = ["amber", "blue", "green", "violet", "neutral", "fuchsia"] as const;
export type SignHue = (typeof signHues)[number];

export interface SkillSign {
  initials: string;
  hue: SignHue | null;
}

export interface LibrarySkill extends SkillOption {
  ownedBy: SkillOwner | null;
  source: string;
  version: number | null;
  menuTokens: number | null;
  uses: SkillUse[];
  copies: SkillCopy[];
  edited: boolean;
  unreadable: boolean;
  neverShared: boolean;
  provenance: SkillProvenance | null;
  sign: SkillSign;
}

export interface SkillFault {
  path: string;
  reason: string;
}

export interface SkillShelf {
  skills: LibrarySkill[];
  faults: SkillFault[];
}

export function parseOwner(label: string): SkillOwner | null {
  const split = label.indexOf(":");
  const kind = oneOf(split === -1 ? label : label.slice(0, split), ownerKinds);
  const name = split === -1 ? "" : label.slice(split + 1);
  return kind === null || (kind !== "me" && name === "") ? null : { kind, name };
}

export function ownerLabel(owner: SkillOwner): string {
  return owner.kind === "me" ? owner.kind : `${owner.kind}:${owner.name}`;
}

export function rowsOf(row: Row, key: string): Row[] {
  const value = row[key];
  return Array.isArray(value) ? value.filter(isRow) : [];
}

export function countOf(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function versionOf(row: Row): number | null {
  const version = Number(text(row, "version"));
  return Number.isInteger(version) && version > 0 ? version : null;
}

function provenanceOf(row: Row): SkillProvenance | null {
  const from = row.provenance;
  if (!isRow(from)) {
    return null;
  }
  const kind = oneOf(text(from, "kind"), provenanceKinds);
  const name = text(from, "name");
  return kind === null || name === "" ? null : { kind, name, ref: text(from, "ref") };
}

function signOf(row: Row): SkillSign {
  const sign = isRow(row.sign) ? row.sign : {};
  return {
    initials: text(sign, "initials").slice(0, 2),
    hue: oneOf(text(sign, "hue"), signHues),
  };
}

export function useOf(row: Row): SkillUse {
  return {
    agent: text(row, "agent"),
    condition: text(row, "condition"),
    inherited: row.inherited === true,
  };
}

function copyOf(row: Row): SkillCopy {
  return {
    root: text(row, "root"),
    path: text(row, "path"),
    state: text(row, "state"),
    host: text(row, "host"),
  };
}

function librarySkillOf(row: Row): LibrarySkill | null {
  const option = skillOptionOf(row);
  return option === null
    ? null
    : {
        ...option,
        ownedBy: parseOwner(text(row, "owner")),
        source: text(row, "source"),
        version: versionOf(row),
        menuTokens: countOf(row, "menuTokens"),
        uses: rowsOf(row, "uses").map(useOf),
        copies: rowsOf(row, "copies").map(copyOf),
        edited: rowsOf(row, "edits").length > 0,
        unreadable: row.unreadable === true,
        neverShared: row.everShared === false,
        provenance: provenanceOf(row),
        sign: signOf(row),
      };
}

function faultOf(row: Row): SkillFault | null {
  const path = text(row, "path") || text(row, "label");
  const reason = text(row, "reason") || text(row, "cause") || text(row, "fault");
  return path === "" && reason === "" ? null : { path, reason };
}

export function parseSkillShelf(json: string): SkillShelf | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded) || !decoded.every(isRow)) {
    return null;
  }
  return {
    skills: decoded.map(librarySkillOf).filter((skill) => skill !== null),
    faults: decoded
      .filter((row) => text(row, "name") === "")
      .map(faultOf)
      .filter((fault) => fault !== null),
  };
}

export function isInLibrary(skill: LibrarySkill): boolean {
  return skill.ownedBy !== null;
}

export function isReadOnly(skill: LibrarySkill): boolean {
  return skill.source === pluginSource;
}

export interface SkillVersion {
  number: number;
  at: string;
  author: string;
  note: string;
}

export interface SkillSheet {
  version: number | null;
  description: string;
  files: string[];
  openTokens: number | null;
  body: string;
}

export function parseSkillSheet(json: string): SkillSheet | null {
  const decoded = decodeJson(json);
  return isRow(decoded)
    ? {
        version: countOf(decoded, "version"),
        description: text(decoded, "description"),
        files: textList(decoded, "files"),
        openTokens: countOf(decoded, "openTokens"),
        body: text(decoded, "body"),
      }
    : null;
}

function skillVersionOf(row: Row): SkillVersion | null {
  const number = countOf(row, "number");
  return number === null
    ? null
    : { number, at: text(row, "at"), author: text(row, "author"), note: text(row, "note") };
}

export function parseSkillVersions(json: string): SkillVersion[] | null {
  const decoded = decodeJson(json);
  return Array.isArray(decoded) && decoded.every(isRow)
    ? decoded.map(skillVersionOf).filter((version) => version !== null)
    : null;
}

const skill = family("skill");

export const skillShowVerb = skill.read("show", parseSkillSheet, {
  json: true,
  operands: ["name"] as const,
});
export const skillVersionsVerb = skill.read("versions", parseSkillVersions, {
  json: true,
  operands: ["name"] as const,
});
