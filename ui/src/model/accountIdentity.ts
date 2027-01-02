import type { Language } from "../i18n";
import { list } from "../verbs/call";
import { family } from "../verbs/declare";
import { type ConnectionRow, connectionListVerb } from "./connections";
import { itemsOf } from "./listing";
import {
  type AccountConnection,
  type AccountIdentity,
  type AccountLimits,
  accountConnections,
  accountRef,
} from "./providers";
import { decodeRows, type Row, text } from "./wire";

export interface AccountLogin {
  vendor: string;
  name: string;
  login: string;
  connection?: AccountConnection;
}

export interface AccountIdentities {
  logins: readonly AccountLogin[];
  connections: readonly ConnectionRow[];
}

export const noIdentities: AccountIdentities = { logins: [], connections: [] };

function parseAccountLogin(row: Row): AccountLogin | null {
  const vendor = text(row, "vendor");
  const name = text(row, "name");
  if (vendor === "" || name === "") {
    return null;
  }
  const connection = accountConnections.find((state) => state === text(row, "state"));
  return {
    vendor,
    name,
    login: text(row, "login"),
    ...(connection === undefined ? {} : { connection }),
  };
}

export function parseAccountLogins(json: string): AccountLogin[] | null {
  return decodeRows(json, parseAccountLogin);
}

const accountListVerb = family("account").read("list", parseAccountLogins, { json: true });

export async function loadAccountIdentities(language: Language): Promise<AccountIdentities> {
  const [logins, connections] = await Promise.all([
    list(accountListVerb, {}, language),
    list(connectionListVerb, {}, language),
  ]);
  return { logins: itemsOf(logins), connections: itemsOf(connections) };
}

function identityOf(entry: AccountLimits, identities: AccountIdentities): AccountIdentity {
  const { vendor, account } = entry;
  const login = identities.logins.find((row) => row.vendor === vendor && row.name === account);
  const key = identities.connections.find((row) => row.id === accountRef(vendor, account));
  return {
    ...(login === undefined || login.login === "" ? {} : { login: login.login }),
    ...(login?.connection === undefined ? {} : { connection: login.connection }),
    ...(key === undefined || key.keyHint === "" ? {} : { keyHint: key.keyHint }),
    ...(key?.keyStore === undefined ? {} : { keyStore: key.keyStore }),
  };
}

export function withIdentities(
  accounts: readonly AccountLimits[],
  identities: AccountIdentities,
): AccountLimits[] {
  return accounts.map((entry) => ({ ...entry, ...identityOf(entry, identities) }));
}
