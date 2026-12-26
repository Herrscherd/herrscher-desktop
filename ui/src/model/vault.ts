import { family } from "../verbs/declare";

export interface VaultSecret {
  name: string;
  kind: string;
  updatedAt: string;
}

export interface Vault {
  secrets: VaultSecret[];
  notes: string[];
}

const secretLine = /^(.+?) {2}(\S+) {2}(\d{4}-\d\d-\d\dT\S+)$/;

function secretOf(line: string): VaultSecret | null {
  const [, name = "", kind = "", updatedAt = ""] = secretLine.exec(line) ?? [];
  return name === "" ? null : { name, kind, updatedAt };
}

export function parseVault(listed: string): Vault {
  const lines = listed.split("\n").filter((line) => line.trim() !== "");
  const secrets = lines.flatMap((line) => secretOf(line) ?? []);
  const notes = lines.filter((line) => secretOf(line) === null);
  return { secrets, notes: secrets.length === 0 ? notes.slice(0, -1) : notes };
}

export const vaultListVerb = family("vault").read("list", parseVault);
