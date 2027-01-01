import type { Language, MessageKey, Translate } from "../i18n";
import { list } from "../verbs/call";
import { family, text } from "../verbs/declare";
import type { Listing } from "./listing";

export interface MemoryHit {
  key: string;
  kind: string;
  title: string;
}

const memoryKinds = [
  "organization",
  "project",
  "repo",
  "server",
  "architecture",
  "production",
  "session",
  "decision",
  "user",
  "agent",
  "domain",
  "transcript",
  "skill",
  "feedback",
  "reference",
] as const;

export function memoryKindKey(kind: string): MessageKey | null {
  const known = memoryKinds.find((candidate) => candidate === kind);
  return known === undefined ? null : `memory.kind.${known}`;
}

export function memoryKindText(kind: string, translate: Translate): string {
  const key = memoryKindKey(kind);
  return key === null ? kind : translate(key);
}

const hitLine = /^([^\t]+)\t\[([^\]\t]*)\]\t(.*)$/;

export function parseMemorySearch(output: string): MemoryHit[] {
  const hits: MemoryHit[] = [];
  for (const line of output.split("\n")) {
    const match = hitLine.exec(line);
    if (match !== null) {
      const [, key = "", kind = "", title = ""] = match;
      hits.push({ key, kind, title });
    }
  }
  return hits;
}

export const memorySearchDelayMs = 250;

export function scheduleMemorySearch(run: () => void, delayMs = memorySearchDelayMs): () => void {
  const timer = setTimeout(run, delayMs);
  return () => clearTimeout(timer);
}

const memorySearchVerb = family("memory").read("search", parseMemorySearch, {
  params: { text: text(true) },
});

export function loadMemorySearch(language: Language, query: string): Promise<Listing<MemoryHit>> {
  return list(memorySearchVerb, { text: query }, language);
}
