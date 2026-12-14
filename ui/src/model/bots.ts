import type { Language } from "../i18n";
import { type AgentProfile, gatewaysOf, loadAgentProfile } from "./agentProfile";
import { loadAgents } from "./creation";
import type { Listing } from "./listing";

export function botsOf(profiles: readonly AgentProfile[]): AgentProfile[] {
  return profiles.filter((profile) => linkedGateways(profile).length > 0);
}

export function linkedGateways(profile: AgentProfile): string[] {
  return gatewaysOf(profile)
    .filter((gateway) => gateway.linked)
    .map((gateway) => gateway.kind);
}

export async function loadBots(language: Language): Promise<Listing<AgentProfile>> {
  const agents = await loadAgents(language);
  if (!agents.ok) {
    return agents;
  }
  const profiles = await Promise.all(
    agents.items.map((agent) => loadAgentProfile(agent.name, language)),
  );
  const failed = profiles.find((load) => !load.ok);
  if (failed !== undefined && !failed.ok) {
    return { ok: false, failure: failed.failure };
  }
  const readable = profiles.flatMap((load) => (load.ok ? [load.profile] : []));
  return { ok: true, items: botsOf(readable) };
}
