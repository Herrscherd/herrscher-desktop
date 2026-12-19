import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import { type Notice, parseNotice } from "./health";
import { loadMCPRegistry, type MCPRuleWord } from "./mcp";
import { failureOf } from "./reviewActions";

export interface MCPScope {
  agent: string;
  session: string;
  defaults: boolean;
}

export interface MCPStdioDraft {
  name: string;
  command: string;
  args: string;
}

export interface MCPRemoteDraft {
  name: string;
  url: string;
}

export function addStdioArgv(draft: MCPStdioDraft): string[] {
  const argv = ["mcp", "add", `--name=${draft.name}`, `--command=${draft.command}`];
  return draft.args.trim() === "" ? argv : [...argv, `--args=${draft.args}`];
}

export function addRemoteArgv(draft: MCPRemoteDraft): string[] {
  return ["mcp", "add", `--name=${draft.name}`, `--url=${draft.url}`];
}

export function importArgv(from: string, trustTracked: boolean): string[] {
  const argv = ["mcp", "import", `--from=${from}`];
  return trustTracked ? [...argv, "--trust-tracked"] : argv;
}

export function connectArgv(name: string): string[] {
  return ["mcp", "connect", `--name=${name}`];
}

export function ruleArgv(name: string, tool: string, rule: MCPRuleWord): string[] {
  return ["mcp", "rule", `--name=${name}`, `--tool=${tool}`, `--rule=${rule}`];
}

function scopeFlags(scope: MCPScope): string[] {
  if (scope.agent !== "") {
    return [`--agent=${scope.agent}`];
  }
  if (scope.session !== "") {
    return [`--session=${scope.session}`];
  }
  return scope.defaults ? ["--default"] : [];
}

export function toggleArgv(name: string, disabled: boolean, scope: MCPScope): string[] {
  return ["mcp", disabled ? "disable" : "enable", `--name=${name}`, ...scopeFlags(scope)];
}

export function agentUseArgv(name: string, available: boolean, agent: string): string[] {
  return toggleArgv(name, !available, { agent, session: "", defaults: false });
}

async function perform(argv: string[], language: Language): Promise<Failure | null> {
  return failureOf(await runCommand(argv, language));
}

export function addStdioServer(draft: MCPStdioDraft, language: Language): Promise<Failure | null> {
  return perform(addStdioArgv(draft), language);
}

export function addRemoteServer(
  draft: MCPRemoteDraft,
  language: Language,
): Promise<Failure | null> {
  return perform(addRemoteArgv(draft), language);
}

export interface ImportOutcome {
  failure: Failure | null;
  notice: Notice | null;
  count: number | null;
}

export function refusalNoticeOf(outcome: CommandOutcome): Notice | null {
  if (!outcome.ok || outcome.reply.kind !== "refused") {
    return null;
  }
  return parseNotice(outcome.reply.notice ?? "");
}

async function registrySize(language: Language): Promise<number | null> {
  const registry = await loadMCPRegistry(language);
  return registry.ok ? registry.items.length : null;
}

export async function importServers(
  from: string,
  trustTracked: boolean,
  language: Language,
): Promise<ImportOutcome> {
  const before = await registrySize(language);
  const outcome = await runCommand(importArgv(from, trustTracked), language);
  const failure = failureOf(outcome);
  if (failure !== null) {
    return { failure, notice: refusalNoticeOf(outcome), count: null };
  }
  const after = await registrySize(language);
  return {
    failure: null,
    notice: null,
    count: before === null || after === null ? null : after - before,
  };
}

export function connectServer(name: string, language: Language): Promise<Failure | null> {
  return perform(connectArgv(name), language);
}

export function setToolRule(
  name: string,
  tool: string,
  rule: MCPRuleWord,
  language: Language,
): Promise<Failure | null> {
  return perform(ruleArgv(name, tool, rule), language);
}

export function setAgentUse(
  name: string,
  agent: string,
  available: boolean,
  language: Language,
): Promise<Failure | null> {
  return perform(agentUseArgv(name, available, agent), language);
}

export function defaultUseArgv(name: string, available: boolean): string[] {
  return toggleArgv(name, !available, { agent: "", session: "", defaults: true });
}

export function setDefaultUse(
  name: string,
  available: boolean,
  language: Language,
): Promise<Failure | null> {
  return perform(defaultUseArgv(name, available), language);
}
