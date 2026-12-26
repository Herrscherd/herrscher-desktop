import type { AccountLogin } from "./accountIdentity";
import type { AgentEdit } from "./agentFields";
import type { ListedBot } from "./botList";
import type { ModelOption } from "./models";

type Engine = Pick<ListedBot, "vendor" | "model" | "account">;

export interface BotEngine {
  value: string;
  model: string;
  account: string;
}

function engineOf(model: string, account: string): BotEngine {
  return { value: JSON.stringify([model, account]), model, account };
}

export function currentEngine(bot: Engine): BotEngine {
  return engineOf(bot.model, bot.account);
}

export function botEngines(
  bot: Engine,
  models: readonly ModelOption[],
  logins: readonly AccountLogin[],
): BotEngine[] {
  const ofVendor = <T extends { vendor: string }>(rows: readonly T[]) =>
    rows.filter((row) => row.vendor === bot.vendor);
  const accounts = new Set([bot.account, ...ofVendor(logins).map((login) => login.name)]);
  const served = new Set([bot.model, ...ofVendor(models).map((model) => model.id)]);
  return [...served].flatMap((model) => [...accounts].map((account) => engineOf(model, account)));
}

export function engineEdits(bot: Engine, chosen: BotEngine): AgentEdit[] {
  const edits: AgentEdit[] = [];
  if (chosen.model !== bot.model) {
    edits.push({ kind: "field", field: "model", value: chosen.model });
  }
  if (chosen.account !== bot.account) {
    edits.push({ kind: "field", field: "account", value: chosen.account });
  }
  return edits;
}
