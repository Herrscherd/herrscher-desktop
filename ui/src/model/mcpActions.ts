import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";
import type { MCPRuleWord } from "./mcp";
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

export function toggleArgv(name: string, disabled: boolean, scope: MCPScope): string[] {
  const argv = ["mcp", disabled ? "disable" : "enable", `--name=${name}`];
  if (scope.agent !== "") {
    argv.push(`--agent=${scope.agent}`);
  }
  if (scope.session !== "") {
    argv.push(`--session=${scope.session}`);
  }
  return scope.defaults ? [...argv, "--default"] : argv;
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

export function importServers(
  from: string,
  trustTracked: boolean,
  language: Language,
): Promise<Failure | null> {
  return perform(importArgv(from, trustTracked), language);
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

export function setServerDisabled(
  name: string,
  disabled: boolean,
  scope: MCPScope,
  language: Language,
): Promise<Failure | null> {
  return perform(toggleArgv(name, disabled, scope), language);
}
