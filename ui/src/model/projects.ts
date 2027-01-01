import { family } from "../verbs/declare";
import { wordInitials } from "./agents";
import { decodeJson, isRow, text, textList } from "./wire";

export interface ProjectMark {
  name: string;
  abbrev: string;
}

export interface ProjectRow extends ProjectMark {
  repos: string[];
  reviewer?: string | undefined;
  finish?: SessionFinish | undefined;
  hosts?: string[] | undefined;
}

export const sessionFinishes = ["pull-request"] as const;
export type SessionFinish = (typeof sessionFinishes)[number];

export function projectMonogram(mark: ProjectMark): string {
  return mark.abbrev !== "" ? mark.abbrev : wordInitials(mark.name);
}

export function projectMarkOf(name: string, listed: readonly ProjectMark[]): ProjectMark {
  return listed.find((project) => project.name === name) ?? { name, abbrev: "" };
}

export function projectRowOf(name: string, listed: readonly ProjectRow[]): ProjectRow {
  return listed.find((project) => project.name === name) ?? { name, abbrev: "", repos: [] };
}

export function projectRepo(row: ProjectRow): string {
  const [only, ...others] = row.repos;
  return only !== undefined && others.length === 0 ? only : "";
}

export function parseProjectList(json: string): ProjectRow[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const rows: ProjectRow[] = [];
  for (const item of decoded) {
    if (!isRow(item)) {
      continue;
    }
    const name = text(item, "name");
    if (name !== "") {
      rows.push({
        name,
        abbrev: text(item, "abbrev"),
        repos: textList(item, "repos"),
        reviewer: text(item, "reviewer") || undefined,
        finish: sessionFinishes.find((finish) => finish === item.finish),
        hosts: Array.isArray(item.hosts) ? textList(item, "hosts") : undefined,
      });
    }
  }
  return rows;
}

export const projectListVerb = family("project").read("list", parseProjectList, { json: true });
