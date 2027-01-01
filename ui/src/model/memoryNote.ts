import type { Language } from "../i18n";
import { callOf, type DaemonCall, pluginCall, pluginRead, read } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import type { Reading } from "./listing";
import { memoryPaths } from "./memoryPaths";
import { decodeJson, isRow, text } from "./wire";

export interface MemoryNote {
  key: string;
  kind: string;
  title: string;
  body: string;
}

export type OpenedMemory = { note: MemoryNote; place: null } | { note: null; place: string };

export function parseMemoryNote(json: string): MemoryNote | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || typeof decoded.body !== "string") {
    return null;
  }
  const key = text(decoded, "key");
  const kind = text(decoded, "kind");
  return key === "" || kind === ""
    ? null
    : { key, kind, title: text(decoded, "title"), body: decoded.body };
}

export function parseMemoryPlace(json: string): string | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const file = text(decoded, "File");
  return file === "" ? text(decoded, "Link") : file;
}

const memoryFamily = family("memory");
const locateVerb = memoryFamily.read("locate", parseMemoryPlace, {
  params: { key: textParam(true) },
  json: true,
});
const recordVerb = memoryFamily.act("record", {
  params: {
    key: textParam(true),
    kind: textParam(true),
    title: textParam(),
    body: textParam(),
  },
});

export async function openMemory(
  key: string,
  readsText: boolean,
  language: Language,
): Promise<Reading<OpenedMemory>> {
  if (readsText) {
    const note = await pluginRead(
      pluginCall(memoryPaths.show, { key }, true),
      language,
      parseMemoryNote,
    );
    return note.ok ? { ok: true, value: { note: note.value, place: null } } : note;
  }
  const place = await read(locateVerb, { key }, language);
  return place.ok ? { ok: true, value: { note: null, place: place.value } } : place;
}

export function recordMemoryCall({ key, kind, title, body }: MemoryNote): DaemonCall {
  return callOf(recordVerb, { key, kind, title, body });
}
