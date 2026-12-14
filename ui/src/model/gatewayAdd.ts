import type { Language } from "../i18n";
import { type AgentWrite, writeAgent } from "./agentWrite";

export interface GatewayDraft {
  type: string;
  name: string;
}

export function gatewayAddArgv(draft: GatewayDraft): string[] {
  const name = draft.name.trim();
  return [draft.type, "add", name, `--kind=${draft.type}`];
}

export function canAddGateway(draft: GatewayDraft, adding: boolean): boolean {
  return draft.type !== "" && draft.name.trim() !== "" && !adding;
}

export function addGateway(draft: GatewayDraft, language: Language): Promise<AgentWrite> {
  return writeAgent(gatewayAddArgv(draft), language);
}
