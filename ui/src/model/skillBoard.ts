import type { Language } from "../i18n";
import { list, pluginRead, read, reply } from "../verbs/call";
import type { AgentOption } from "./agents";
import { loadDaemonVerbs, verbAt } from "./commands";
import { loadAgents } from "./creation";
import { readingOfListing } from "./daemonResource.svelte";
import { type Reading, readingOutcome } from "./listing";
import { memoryPaths } from "./memoryPaths";
import { organisationNamesVerb } from "./organisations";
import { projectListVerb } from "./projects";
import {
  isInLibrary,
  type LibrarySkill,
  parseSkillShelf,
  type SkillShelf,
  type SkillSheet,
  type SkillVersion,
  skillShowVerb,
  skillVersionsVerb,
} from "./skillLibrary";
import { skillProjectionsCall, skillProjectionsPath } from "./skillPaths";
import {
  type SkillChange,
  type SkillProposals,
  skillChangeVerb,
  skillProposalsVerb,
} from "./skillProposals";
import {
  type FoundSkill,
  parseProjections,
  type SkillProjection,
  type SkillRepo,
  skillFoundVerb,
  skillRepoListVerb,
} from "./skillSources";
import { type SkillUsage, skillUsageVerb, usageDays } from "./skillUsage";
import { skillListVerb } from "./skills";

export interface SkillBoard {
  shelf: SkillShelf;
  agents: AgentOption[];
  proposals: Reading<SkillProposals>;
  usage: Reading<SkillUsage>;
  found: Reading<FoundSkill[]>;
  repos: Reading<SkillRepo[]>;
  projections: Reading<SkillProjection[]>;
  projects: string[];
  organisations: string[];
  learned: { reads: boolean; approves: boolean; refuses: boolean };
}

export async function loadSkillBoard(language: Language): Promise<Reading<SkillBoard>> {
  const [listed, agents, verbs, proposals, usage, found, repos, projects, organisations] =
    await Promise.all([
      reply(skillListVerb, {}, language),
      loadAgents(language).then(readingOfListing),
      loadDaemonVerbs(language).then(readingOfListing),
      read(skillProposalsVerb, {}, language),
      read(skillUsageVerb, { days: usageDays }, language),
      read(skillFoundVerb, {}, language),
      read(skillRepoListVerb, {}, language),
      list(projectListVerb, {}, language),
      read(organisationNamesVerb, {}, language),
    ]);
  const shelf = readingOutcome(listed, parseSkillShelf, skillListVerb.path.join(" "));
  if (!shelf.ok) {
    return shelf;
  }
  if (!agents.ok) {
    return agents;
  }
  if (!verbs.ok) {
    return verbs;
  }
  const announces = (path: readonly string[]) => verbAt(verbs.value, path) !== null;
  const projections: Reading<SkillProjection[]> = announces(skillProjectionsPath)
    ? await pluginRead(skillProjectionsCall, language, parseProjections)
    : { ok: true, value: [] };
  return {
    ok: true,
    value: {
      shelf: shelf.value,
      agents: agents.value,
      proposals,
      usage,
      found,
      repos,
      projections,
      projects: projects.ok ? projects.items.map((project) => project.name) : [],
      organisations: organisations.ok ? organisations.value : [],
      learned: {
        reads: announces(memoryPaths.skillText),
        approves: announces(memoryPaths.skillApproval),
        refuses: announces(memoryPaths.skillRefusal),
      },
    },
  };
}

export interface SkillRecord {
  sheet: SkillSheet;
  versions: SkillVersion[];
  change: SkillChange | null;
}

export async function loadSkillRecord(
  skill: LibrarySkill,
  proposalId: string | null,
  language: Language,
): Promise<Reading<SkillRecord | null>> {
  if (!isInLibrary(skill) || skill.unreadable) {
    return { ok: true, value: null };
  }
  const [sheet, versions, change] = await Promise.all([
    read(skillShowVerb, { operands: [skill.name] }, language),
    read(skillVersionsVerb, { operands: [skill.name] }, language),
    proposalId === null
      ? null
      : read(skillChangeVerb, { operands: [skill.name, proposalId] }, language),
  ]);
  if (!sheet.ok) {
    return sheet;
  }
  if (!versions.ok) {
    return versions;
  }
  if (change !== null && !change.ok) {
    return change;
  }
  return {
    ok: true,
    value: { sheet: sheet.value, versions: versions.value, change: change?.value ?? null },
  };
}
