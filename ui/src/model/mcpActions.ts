import { type CommandOutcome, type Failure, outcomeFailure } from "../daemon";
import type { Language } from "../i18n";
import { callFailure, callOf, sendCall, type VerbCall } from "../verbs/call";
import {
  mcpAdd,
  mcpConnect,
  mcpDisable,
  mcpEnable,
  mcpImport,
  mcpRestart,
  mcpRule,
} from "../verbs/catalog";
import { type Notice, parseNotice } from "./health";
import { loadMCPRegistry, type MCPRuleWord } from "./mcp";

export type MCPScope =
  | { kind: "everywhere" }
  | { kind: "defaults" }
  | { kind: "agent"; agent: string }
  | { kind: "session"; session: string };

export interface MCPStdioDraft {
  name: string;
  command: string;
  args: string;
}

export interface MCPRemoteDraft {
  name: string;
  url: string;
}

export function addStdioCall(draft: MCPStdioDraft): VerbCall {
  return callOf(mcpAdd, {
    name: draft.name,
    command: draft.command,
    args: draft.args.trim() === "" ? undefined : draft.args,
  });
}

export function addRemoteCall(draft: MCPRemoteDraft): VerbCall {
  return callOf(mcpAdd, { name: draft.name, url: draft.url });
}

export function toggleCall(name: string, disabled: boolean, scope: MCPScope): VerbCall {
  const input = {
    name,
    agent: scope.kind === "agent" ? scope.agent : undefined,
    session: scope.kind === "session" ? scope.session : undefined,
    default: scope.kind === "defaults" || undefined,
  };
  return disabled ? callOf(mcpDisable, input) : callOf(mcpEnable, input);
}

export function setDisabled(
  name: string,
  disabled: boolean,
  language: Language,
): Promise<Failure | null> {
  return callFailure(toggleCall(name, disabled, { kind: "everywhere" }), language);
}

export function addStdioServer(draft: MCPStdioDraft, language: Language): Promise<Failure | null> {
  return callFailure(addStdioCall(draft), language);
}

export function addRemoteServer(
  draft: MCPRemoteDraft,
  language: Language,
): Promise<Failure | null> {
  return callFailure(addRemoteCall(draft), language);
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

export function importCall(from: string, trustTracked: boolean): VerbCall {
  return callOf(mcpImport, { from, "trust-tracked": trustTracked || undefined });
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
  const outcome = await sendCall(importCall(from, trustTracked), language);
  const failure = outcomeFailure(outcome);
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

export function connectCall(name: string): VerbCall {
  return callOf(mcpConnect, { name });
}

export function connectServer(name: string, language: Language): Promise<Failure | null> {
  return callFailure(connectCall(name), language);
}

export function restartCall(name: string): VerbCall {
  return callOf(mcpRestart, { name });
}

export function restartServer(name: string, language: Language): Promise<Failure | null> {
  return callFailure(restartCall(name), language);
}

export function ruleCall(name: string, tool: string, rule: MCPRuleWord): VerbCall {
  return callOf(mcpRule, { name, tool, rule });
}

export function setToolRule(
  name: string,
  tool: string,
  rule: MCPRuleWord,
  language: Language,
): Promise<Failure | null> {
  return callFailure(ruleCall(name, tool, rule), language);
}

export function agentUseCall(name: string, available: boolean, agent: string): VerbCall {
  return toggleCall(name, !available, { kind: "agent", agent });
}

export function defaultUseCall(name: string, available: boolean): VerbCall {
  return toggleCall(name, !available, { kind: "defaults" });
}

export function setAgentUse(
  name: string,
  agent: string,
  available: boolean,
  language: Language,
): Promise<Failure | null> {
  return callFailure(agentUseCall(name, available, agent), language);
}

export function setDefaultUse(
  name: string,
  available: boolean,
  language: Language,
): Promise<Failure | null> {
  return callFailure(defaultUseCall(name, available), language);
}

export function sessionUseCall(name: string, available: boolean, session: string): VerbCall {
  return toggleCall(name, !available, { kind: "session", session });
}

export function setSessionUse(
  name: string,
  session: string,
  available: boolean,
  language: Language,
): Promise<Failure | null> {
  return callFailure(sessionUseCall(name, available, session), language);
}
