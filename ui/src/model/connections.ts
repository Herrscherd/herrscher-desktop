import { family } from "../verbs/declare";
import { decodeRows, instant, type Row, text } from "./wire";

export interface ConnectionRow {
  id: string;
  type: string;
  owner: string;
  isDefault: boolean;
  lastUsed: number | null;
  keyHint: string;
}

function parseConnection(row: Row): ConnectionRow | null {
  const id = text(row, "id");
  if (id === "") {
    return null;
  }
  return {
    id,
    type: text(row, "type"),
    owner: text(row, "owner"),
    isDefault: row.default === true,
    lastUsed: instant(row, "lastUsed"),
    keyHint: text(row, "keyHint"),
  };
}

export function parseConnections(json: string): ConnectionRow[] | null {
  return decodeRows(json, parseConnection);
}

export const connectionListVerb = family("connection").read("list", parseConnections, {
  json: true,
});

export function connectionTitle(row: ConnectionRow): string {
  const separator = row.id.indexOf(":");
  return separator === -1 ? row.id : row.id.slice(separator + 1);
}
