import { family } from "../verbs/declare";
import { wordInitials } from "./agents";
import { decodeJson, isRow, text } from "./wire";

export interface ProjectMark {
  name: string;
  abbrev: string;
}

export interface ProjectRow extends ProjectMark {
  repos: number;
}

export function projectMonogram(mark: ProjectMark): string {
  return mark.abbrev !== "" ? mark.abbrev : wordInitials(mark.name);
}

export function projectMarkOf(name: string, listed: readonly ProjectMark[]): ProjectMark {
  return listed.find((project) => project.name === name) ?? { name, abbrev: "" };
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
        repos: Array.isArray(item.repos) ? item.repos.length : 0,
      });
    }
  }
  return rows;
}

export const projectListVerb = family("project").read("list", parseProjectList, { json: true });
