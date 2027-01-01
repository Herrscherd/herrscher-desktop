import type { Language } from "../i18n";
import { pluginRead, read } from "../verbs/call";
import { loadDaemonVerbs, verbAt } from "./commands";
import { loadHostRows } from "./creation";
import { readingOfListing } from "./daemonResource.svelte";
import { hostLimitsPath } from "./hostLimits";
import {
  type HostPlacement,
  hostPlacementCall,
  hostPlacementPath,
  parseHostPlacement,
} from "./hostPlacement";
import { type HostRow, hostTable } from "./hosts";
import type { Reading } from "./listing";
import { type ProjectRow, projectListVerb } from "./projects";

export interface HostBoard {
  hosts: HostRow[];
  projects: Reading<ProjectRow[]>;
  placement: Reading<HostPlacement> | null;
  keepsLimits: boolean;
}

export async function loadHostBoard(language: Language): Promise<Reading<HostBoard>> {
  const [hosts, verbs, projects] = await Promise.all([
    loadHostRows(language).then(readingOfListing),
    loadDaemonVerbs(language).then(readingOfListing),
    read(projectListVerb, {}, language),
  ]);
  if (!hosts.ok) {
    return hosts;
  }
  if (!verbs.ok) {
    return verbs;
  }
  const placement =
    verbAt(verbs.value, hostPlacementPath) === null
      ? null
      : await pluginRead(hostPlacementCall, language, parseHostPlacement);
  return {
    ok: true,
    value: {
      hosts: hostTable(hosts.value),
      projects,
      placement,
      keepsLimits: verbAt(verbs.value, hostLimitsPath) !== null,
    },
  };
}
