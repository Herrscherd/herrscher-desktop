import type { Language } from "../i18n";
import { type AgentProfile, gatewaysOf, loadAgentProfile } from "./agentProfile";
import { settleLimited } from "./concurrency";
import { loadAgents } from "./creation";
import type { Listing } from "./listing";

const profileReadWidth = 4;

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
  const profiles = await settleLimited(agents.items, profileReadWidth, (agent) =>
    loadAgentProfile(agent.name, language),
  );
  const readable: AgentProfile[] = [];
  for (const outcome of profiles) {
    if (outcome.status === "rejected") {
      return { ok: false, failure: { code: "pipe_broken", detail: String(outcome.reason) } };
    }
    if (!outcome.value.ok) {
      return { ok: false, failure: outcome.value.failure };
    }
    readable.push(outcome.value.profile);
  }
  return { ok: true, items: botsOf(readable) };
}
