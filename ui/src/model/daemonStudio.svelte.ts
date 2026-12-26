import type { Language } from "../i18n";
import { type AgentStudio, bareStudio, studioOf } from "./agentStudio";
import { loadDaemonVerbs } from "./commands";
import { daemonResource, readingOfListing } from "./daemonResource.svelte";

export function daemonStudio(
  language: Language,
  online: () => boolean,
): { readonly current: AgentStudio } {
  const verbs = daemonResource(() => loadDaemonVerbs(language).then(readingOfListing), { online });
  const studio = $derived(verbs.value === null ? bareStudio : studioOf(verbs.value));
  return {
    get current() {
      return studio;
    },
  };
}
