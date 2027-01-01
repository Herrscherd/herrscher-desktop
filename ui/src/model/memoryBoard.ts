import type { Language } from "../i18n";
import { pluginRead } from "../verbs/call";
import { loadDaemonVerbs, verbAt } from "./commands";
import { readingOfListing } from "./daemonResource.svelte";
import type { Reading } from "./listing";
import { loadWholeMemoryList, type MemoryList } from "./memoryList";
import { memoryPaths } from "./memoryPaths";
import { type MemoryRecall, memoryRecallCall, parseMemoryRecall } from "./memoryRecall";

export interface MemoryAbilities {
  readsText: boolean;
  readsSkills: boolean;
  approvesSkills: boolean;
  refusesSkills: boolean;
}

export interface MemoryBoard {
  list: MemoryList;
  recall: Reading<MemoryRecall> | null;
  can: MemoryAbilities;
}

export async function loadMemoryBoard(language: Language): Promise<Reading<MemoryBoard>> {
  const [list, verbs] = await Promise.all([
    loadWholeMemoryList(language),
    loadDaemonVerbs(language).then(readingOfListing),
  ]);
  if (!list.ok) {
    return list;
  }
  if (!verbs.ok) {
    return verbs;
  }
  const announced = (path: readonly string[]) => verbAt(verbs.value, path) !== null;
  return {
    ok: true,
    value: {
      list: list.value,
      recall: announced(memoryPaths.recall)
        ? await pluginRead(memoryRecallCall, language, parseMemoryRecall)
        : null,
      can: {
        readsText: announced(memoryPaths.show),
        readsSkills: announced(memoryPaths.skillText),
        approvesSkills: announced(memoryPaths.skillApproval),
        refusesSkills: announced(memoryPaths.skillRefusal),
      },
    },
  };
}
