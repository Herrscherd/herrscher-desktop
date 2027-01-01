import type { Language, Translate } from "../i18n";
import { callOf, type DaemonCall, read } from "../verbs/call";
import { family, number, text as textParam } from "../verbs/declare";
import type { Reading } from "./listing";
import { type MemoryHit, memoryKindText } from "./memorySearch";
import { agoText, elapsedSince, startOfDay } from "./time";
import { decodeJson, instant, isRow, optionalCount, parseAll, type Row, text } from "./wire";

export const memoryReaches = ["all", "project", "global"] as const;
export type MemoryReach = (typeof memoryReaches)[number];

export interface Memory {
  key: string;
  kind: string;
  title: string;
  summary: string;
  project: string | null;
  agent: string | null;
  recalls: number | null;
  recalledAt: number | null;
  changedAt: number | null;
}

export interface RecalledToday {
  memories: number;
  turns: number | null;
}

export interface MemoryList {
  memories: Memory[];
  total: number;
  truncated: boolean;
  globals: number | null;
  recalledToday: RecalledToday | null;
  recallsWarning: string;
  document: string;
}

const projectsFolder = "projects";
const agentsFolder = "agents";

function placeOf(key: string): Pick<Memory, "project" | "agent"> {
  const [folder, name = ""] = key.split("/");
  return {
    project: folder === projectsFolder && name !== "" ? name : null,
    agent: folder === agentsFolder && name !== "" ? name : null,
  };
}

function memoryOf(row: Row): Memory | null {
  const key = text(row, "id");
  const title = text(row, "title");
  return key === ""
    ? null
    : {
        key,
        title: title === "" ? key : title,
        kind: text(row, "kind"),
        summary: text(row, "summary"),
        ...placeOf(key),
        recalls: optionalCount(row, "recalls"),
        recalledAt: instant(row, "lastRecalledAt"),
        changedAt: instant(row, "date"),
      };
}

function recalledTodayOf(value: unknown): RecalledToday | null {
  const memories = isRow(value) ? optionalCount(value, "memories") : null;
  return isRow(value) && memories !== null
    ? { memories, turns: optionalCount(value, "turns") }
    : null;
}

export function parseMemoryList(json: string): MemoryList | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const memories = parseAll(decoded.memories, memoryOf);
  if (memories === null) {
    return null;
  }
  return {
    memories,
    total: optionalCount(decoded, "total") ?? memories.length,
    truncated: decoded.truncated === true,
    globals: optionalCount(decoded, "globals"),
    recalledToday: recalledTodayOf(decoded.recalledToday),
    recallsWarning: text(decoded, "recallsWarning"),
    document: `${JSON.stringify(decoded, null, 2)}\n`,
  };
}

const memoryFamily = family("memory");
const memoryListVerb = memoryFamily.read("list", parseMemoryList, {
  params: { limit: number() },
  json: true,
});
const memoryForgetVerb = memoryFamily.act("forget", { params: { key: textParam(true) } });

export async function loadWholeMemoryList(language: Language): Promise<Reading<MemoryList>> {
  const first = await read(memoryListVerb, {}, language);
  return first.ok && first.value.truncated
    ? read(memoryListVerb, { limit: first.value.total }, language)
    : first;
}

export function forgetMemoryCall(key: string): DaemonCall {
  return callOf(memoryForgetVerb, { key });
}

export function globalCount(list: MemoryList): number | null {
  if (list.globals !== null) {
    return list.globals;
  }
  return list.truncated ? null : reachedMemories(list.memories, "global").length;
}

export function recalledTodayIn(list: MemoryList, now: number): RecalledToday | null {
  if (list.recalledToday !== null) {
    return list.recalledToday;
  }
  if (list.recallsWarning !== "" || list.truncated) {
    return null;
  }
  const midnight = startOfDay(new Date(now));
  const recalled = list.memories.filter(
    ({ recalledAt }) => recalledAt !== null && recalledAt >= midnight,
  );
  return { memories: recalled.length, turns: null };
}

export function reachedMemories(memories: readonly Memory[], reach: MemoryReach): Memory[] {
  return memories.filter(
    ({ project }) => reach === "all" || (project !== null) === (reach === "project"),
  );
}

export function foundMemories(memories: readonly Memory[], hits: readonly MemoryHit[]): Memory[] {
  const listed = new Map(memories.map((memory) => [memory.key, memory]));
  return hits.map(({ key, kind, title }) => {
    const memory = listed.get(key);
    return memory === undefined
      ? {
          key,
          kind,
          title,
          summary: "",
          ...placeOf(key),
          recalls: null,
          recalledAt: null,
          changedAt: null,
        }
      : { ...memory, kind: memory.kind === "" ? kind : memory.kind };
  });
}

export function reachText(memory: Memory, t: Translate): string {
  return memory.project ?? memory.agent ?? t("memory.reach.everywhere");
}

export function memoryTypeText(kind: string, t: Translate): string {
  return kind === "user" ? t("memory.kind.person") : memoryKindText(kind, t);
}

const daysInWeek = 7;

export function changedText(changedAt: number, now: number, t: Translate): string {
  const elapsed = elapsedSince(changedAt, now);
  return elapsed.unit === "days" && elapsed.count >= daysInWeek
    ? t("time.ago", {
        elapsed: t("memory.weeks", { count: Math.floor(elapsed.count / daysInWeek) }),
      })
    : agoText(changedAt, now, t);
}
