import type { Language, MessageKey } from "../i18n";
import { list, read } from "../verbs/call";
import { family } from "../verbs/declare";
import type { Reading } from "./listing";
import { decodeJson, decodeRows, isRow, type Row, text, textList } from "./wire";

export interface OrganisationMember {
  person: string;
  role: string;
}

export interface Organisation {
  name: string;
  members: OrganisationMember[];
}

export interface PersonRow {
  id: string;
  name: string;
}

const roleKeys = new Map<string, MessageKey>([
  ["admin", "organisation.role.admin"],
  ["member", "organisation.role.member"],
]);

export function organisationRoleKey(role: string): MessageKey | null {
  return roleKeys.get(role) ?? null;
}

export function parseOrganisationNames(json: string): string[] | null {
  const decoded = decodeJson(json);
  return isRow(decoded) ? textList(decoded, "organisations") : null;
}

function parseMember(row: Row): OrganisationMember | null {
  const person = text(row, "person");
  return person === "" ? null : { person, role: text(row, "role") };
}

export function parseMembers(json: string): OrganisationMember[] | null {
  return decodeRows(json, parseMember);
}

function parsePersonRow(row: Row): PersonRow | null {
  const id = text(row, "id");
  return id === "" ? null : { id, name: text(row, "name") || id };
}

export function parsePersons(json: string): PersonRow[] | null {
  return decodeRows(json, parsePersonRow);
}

export const organisationNamesVerb = family("whoami").read("", parseOrganisationNames, {
  json: true,
});
const organisationMembersVerb = family("org").read("members", parseMembers, {
  json: true,
  operands: ["organisation"] as const,
});
export const personListVerb = family("person").read("list", parsePersons, { json: true });

export async function loadOrganisations(language: Language): Promise<Reading<Organisation[]>> {
  const names = await read(organisationNamesVerb, {}, language);
  if (!names.ok) {
    return names;
  }
  const organisations: Organisation[] = [];
  for (const name of names.value) {
    const members = await list(organisationMembersVerb, { operands: [name] }, language);
    if (!members.ok) {
      return members;
    }
    organisations.push({ name, members: members.items });
  }
  return { ok: true, value: organisations };
}

export function isOrganisationName(name: string): boolean {
  return /^[^\s:]+$/.test(name);
}
