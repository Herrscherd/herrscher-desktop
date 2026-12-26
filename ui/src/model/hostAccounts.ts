import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { oneOf } from "./health";
import type { Reading } from "./listing";
import { type AccountLimits, accountConnections, accountUsageOf, limitStatuses } from "./providers";
import { decodeRows, type Row, text } from "./wire";

export interface HostAccounts {
  host: string;
  accounts: AccountLimits[];
  error: string;
}

function parseHostAccount(row: Row): AccountLimits | null {
  const vendor = text(row, "vendor");
  const account = text(row, "name");
  const connection = oneOf(text(row, "state"), accountConnections);
  if (vendor === "" || account === "" || connection === null) {
    return null;
  }
  const login = text(row, "login");
  const keyHint = text(row, "keyHint");
  return {
    vendor,
    account,
    connection,
    status: oneOf(text(row, "status"), limitStatuses) ?? "unavailable",
    ...accountUsageOf(row),
    ...(login === "" ? {} : { login }),
    ...(keyHint === "" ? {} : { keyHint }),
  };
}

function parseHostEntry(row: Row): HostAccounts | null {
  const host = text(row, "host");
  const accounts = decodeRows(JSON.stringify(row.accounts ?? []), parseHostAccount);
  return host === "" || accounts === null ? null : { host, accounts, error: text(row, "error") };
}

export function parseHostAccounts(json: string): HostAccounts[] | null {
  return decodeRows(json, parseHostEntry);
}

const hostAccountsVerb = family("host").read("accounts", parseHostAccounts, {
  json: true,
  params: { name: textParam(true) },
});

export function accountsOnHost(
  host: string,
  listed: readonly HostAccounts[],
): Reading<AccountLimits[]> {
  const entry = listed.find((candidate) => candidate.host === host);
  return entry === undefined || entry.error !== ""
    ? { ok: false, failure: { code: "command_refused", detail: entry?.error ?? "" } }
    : { ok: true, value: entry.accounts };
}

export async function loadHostAccounts(
  language: Language,
  host: string,
): Promise<Reading<AccountLimits[]>> {
  const listed = await read(hostAccountsVerb, { name: host }, language);
  return listed.ok ? accountsOnHost(host, listed.value) : listed;
}
