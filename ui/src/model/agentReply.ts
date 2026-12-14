import type { Language } from "../i18n";
import { type AgentWrite, writeAgent } from "./agentWrite";

export function setReplyArgv(name: string, rule: string): string[] {
  return ["agent", "set-reply", `--name=${name}`, `--rule=${rule}`];
}

export function saveReply(name: string, rule: string, language: Language): Promise<AgentWrite> {
  return writeAgent(setReplyArgv(name, rule), language);
}
