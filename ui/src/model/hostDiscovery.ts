import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { family } from "../verbs/declare";
import { oneOf } from "./health";
import type { Reading } from "./listing";
import { decodeJson, isRow, parseAll, type Row, text } from "./wire";

export const hostRoutes = ["lan", "tailnet", "ssh"] as const;
export type HostRoute = (typeof hostRoutes)[number];

export interface HostCandidate {
  name: string;
  address: string;
  route: HostRoute;
  fingerprint: string;
  verified: boolean;
  sshTarget: string;
}

export interface HostDiscovery {
  candidates: HostCandidate[];
  unreadSources: string[];
}

function candidateOf(row: Row): HostCandidate | null {
  const name = text(row, "name");
  const route = oneOf(text(row, "route"), hostRoutes);
  return name === "" || route === null
    ? null
    : {
        name,
        route,
        address: text(row, "address"),
        fingerprint: text(row, "fingerprint"),
        verified: row.daemon_chain === true,
        sshTarget: text(row, "ssh_target"),
      };
}

export function parseHostDiscovery(json: string): HostDiscovery | null {
  const row = decodeJson(json);
  if (!isRow(row)) {
    return null;
  }
  const candidates = parseAll(row.candidates ?? [], candidateOf);
  const unread = parseAll(row.unavailable ?? [], (source) => text(source, "source") || null);
  return candidates === null || unread === null ? null : { candidates, unreadSources: unread };
}

const hostDiscover = family("host").read("discover", parseHostDiscovery, { json: true });

export function discoverHosts(language: Language): Promise<Reading<HostDiscovery>> {
  return read(hostDiscover, {}, language);
}
