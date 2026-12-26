import type { Language } from "../i18n";
import { pluginRead } from "../verbs/call";
import { type AgentProfile, gatewaysOf, loadAgentProfile } from "./agentProfile";
import { type AgentStudio, studioOf } from "./agentStudio";
import type { AgentOption } from "./agents";
import { botListCall, type ListedBot, type ListedBots, parseBotList } from "./botList";
import { loadDaemonVerbs } from "./commands";
import { settleLimited } from "./concurrency";
import { loadAgents } from "./creation";
import type { Reading } from "./listing";

const profileReadWidth = 4;

export interface BotBoard extends ListedBots {
  studio: AgentStudio;
  agents: AgentOption[];
}

export function botsOfProfile(profile: AgentProfile): ListedBot[] {
  return gatewaysOf(profile)
    .filter((gateway) => gateway.linked)
    .map((gateway) => ({
      agent: profile.name,
      gateway: gateway.kind,
      handle: "",
      place: "",
      active: true,
      readOnly: false,
      validated: false,
      answers: null,
      pending: 0,
      vendor: profile.backend,
      model: profile.model,
      account: profile.account,
      persona: profile.soul,
      roles: [],
      answersTo: null,
      can: null,
      hourly: null,
      daily: null,
      profile,
    }));
}

async function botsOfProfiles(
  agents: readonly AgentOption[],
  language: Language,
): Promise<Reading<ListedBots>> {
  const settled = await settleLimited(agents, profileReadWidth, (agent) =>
    loadAgentProfile(agent.name, language),
  );
  const bots: ListedBot[] = [];
  for (const outcome of settled) {
    if (outcome.status === "rejected") {
      return { ok: false, failure: { code: "pipe_broken", detail: String(outcome.reason) } };
    }
    if (!outcome.value.ok) {
      return { ok: false, failure: outcome.value.failure };
    }
    bots.push(...botsOfProfile(outcome.value.profile));
  }
  return { ok: true, value: { bots, moment: null } };
}

export async function loadBotBoard(language: Language): Promise<Reading<BotBoard>> {
  const [verbs, agents] = await Promise.all([loadDaemonVerbs(language), loadAgents(language)]);
  if (!verbs.ok) {
    return verbs;
  }
  if (!agents.ok) {
    return agents;
  }
  const studio = studioOf(verbs.items);
  const listed = studio.announced.has("listBots")
    ? await pluginRead(botListCall, language, parseBotList)
    : await botsOfProfiles(agents.items, language);
  return listed.ok
    ? { ok: true, value: { studio, agents: agents.items, ...listed.value } }
    : listed;
}
