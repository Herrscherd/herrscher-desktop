import type { Language } from "../i18n";
import { type AgentOption, parseAgentList } from "./agents";
import { type Listing, listing } from "./listing";
import { type ModelOption, parseModelList } from "./models";

export function loadModels(language: Language): Promise<Listing<ModelOption>> {
  return listing(["models", "list", "--json"], language, parseModelList, "models list");
}

export function loadAgents(language: Language): Promise<Listing<AgentOption>> {
  return listing(["agent", "list", "--json"], language, parseAgentList, "agent list");
}
