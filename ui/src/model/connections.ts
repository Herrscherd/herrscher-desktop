import { family } from "../verbs/declare";
import { oneOf } from "./health";
import { decodeRows, instant, type Row, text } from "./wire";

const keyStores = ["vault"] as const;
export type KeyStore = (typeof keyStores)[number];

export interface ConnectionRow {
  id: string;
  type: string;
  owner: string;
  isDefault: boolean;
  lastUsed: number | null;
  keyHint: string;
  keyStore?: KeyStore;
}

function parseConnection(row: Row): ConnectionRow | null {
  const id = text(row, "id");
  if (id === "") {
    return null;
  }
  const keyStore = oneOf(text(row, "keyStore"), keyStores);
  return {
    id,
    type: text(row, "type"),
    owner: text(row, "owner"),
    isDefault: row.default === true,
    lastUsed: instant(row, "lastUsed"),
    keyHint: text(row, "keyHint"),
    ...(keyStore === null ? {} : { keyStore }),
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
