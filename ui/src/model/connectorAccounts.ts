import type { Language } from "../i18n";
import { pluginCall, pluginRead } from "../verbs/call";
import { loadDaemonVerbs, verbKey } from "./commands";
import type { Reading } from "./listing";
import { decodeRows, type Row, text } from "./wire";

export interface ConnectorAccount {
  name: string;
  kind: string;
  isDefault: boolean;
  needsReconnect: boolean;
}

export type ConnectorAccounts = { served: false } | { served: true; accounts: ConnectorAccount[] };

const noAccountsReply = "null";

function parseAccount(row: Row): ConnectorAccount | null {
  const name = text(row, "name");
  if (name === "") {
    return null;
  }
  return {
    name,
    kind: text(row, "kind"),
    isDefault: row.default === true,
    needsReconnect: row.needs_reconnect === true,
  };
}

export function parseConnectorAccounts(json: string): ConnectorAccount[] | null {
  return json.trim() === noAccountsReply ? [] : decodeRows(json, parseAccount);
}

export async function loadConnectorAccounts(
  family: string,
  language: Language,
): Promise<Reading<ConnectorAccounts>> {
  const verbs = await loadDaemonVerbs(language);
  if (!verbs.ok) {
    return verbs;
  }
  const path = [family, "list"];
  if (!verbs.items.some((verb) => verbKey(verb) === path.join(" "))) {
    return { ok: true, value: { served: false } };
  }
  const accounts = await pluginRead(pluginCall(path, {}, true), language, parseConnectorAccounts);
  return accounts.ok ? { ok: true, value: { served: true, accounts: accounts.value } } : accounts;
}
