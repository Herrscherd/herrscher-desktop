import { type PluginCall, pluginCall } from "../verbs/call";
import { family, text as textParam } from "../verbs/declare";
import { type DaemonVerb, verbAt } from "./commands";
import { attachmentsParam, type StagedFile } from "./stagedCopies";
import { decodeJson, isRow, text } from "./wire";

export interface WaitingMessage {
  id: string;
  preview: string;
  text: string | null;
  attachments: number;
}

export interface WaitingLine {
  id: string | null;
  shown: string;
  text: string | null;
  editable: boolean;
}

const cutMark = "…";

const sessionQueue = family("queue").with({ params: { name: textParam(true) } });

export const queueListVerb = sessionQueue.read("list", parseWaitingMessages, { json: true });
export const queueDropVerb = sessionQueue.act("drop", { params: { id: textParam(true) } });

const sendNowPath = ["queue", "now"] as const;
const sendPath = ["session", "send"] as const;
const nowParam = "now";

export function parseWaitingMessages(json: string): WaitingMessage[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const messages: WaitingMessage[] = [];
  for (const row of decoded) {
    if (!isRow(row) || typeof row.id !== "string" || typeof row.preview !== "string") {
      return null;
    }
    const full = text(row, "text");
    messages.push({
      id: row.id,
      preview: row.preview,
      text: full === "" ? null : full,
      attachments: typeof row.attachments === "number" ? row.attachments : 0,
    });
  }
  return messages;
}

function oneLine(written: string): string {
  return written.replace(/\s+/g, " ").trim();
}

function previews(preview: string, written: string): boolean {
  const line = oneLine(written);
  const shown = oneLine(preview);
  return (
    shown === line ||
    (shown.endsWith(cutMark) && line.startsWith(shown.slice(0, -cutMark.length).trimEnd()))
  );
}

export function waitingLines(
  messages: readonly WaitingMessage[],
  written: readonly string[],
): WaitingLine[] {
  const unmatched = [...written];
  const listed = messages.map(({ id, preview, text: full, attachments }): WaitingLine => {
    const index = unmatched.findIndex((local) => previews(preview, local));
    const [local = null] = index === -1 ? [] : unmatched.splice(index, 1);
    const known = full ?? local;
    return { id, shown: preview, text: known, editable: known !== null && attachments === 0 };
  });
  return [
    ...listed,
    ...unmatched.map((local) => ({ id: null, shown: local, text: local, editable: false })),
  ];
}

export function announcesSendWaitingNow(verbs: readonly DaemonVerb[]): boolean {
  return verbAt(verbs, sendNowPath) !== null;
}

export function announcesSendNow(verbs: readonly DaemonVerb[]): boolean {
  return verbAt(verbs, sendPath)?.params.some(({ name }) => name === nowParam) ?? false;
}

export function sendWaitingNowCall(name: string, id: string): PluginCall {
  return pluginCall(sendNowPath, { name, id }, false);
}

export function sendNowCall(
  name: string,
  written: string,
  attached: readonly StagedFile[],
): PluginCall {
  const attachments = attachmentsParam(attached);
  return pluginCall(
    sendPath,
    {
      name,
      text: written,
      ...(attachments === undefined ? {} : { attachments }),
      [nowParam]: "true",
    },
    false,
  );
}
