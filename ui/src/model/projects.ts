import { decodeJson, isRow, text } from "./wire";

export interface ProjectRow {
  name: string;
  repos: number;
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
      rows.push({ name, repos: Array.isArray(item.repos) ? item.repos.length : 0 });
    }
  }
  return rows;
}
