import { type Hue, hues } from "../lib/ui/hue";
import type { Entry, Transcript } from "./events";
import type { SessionStatus } from "./sessions";

export interface ChannelRow {
  name: string;
  entry: Entry;
  order: number;
}

export type Arrivals = Record<string, Record<string, number> | undefined>;

export function channelRows(
  names: readonly string[],
  transcripts: Record<string, Transcript | undefined>,
  arrivals: Arrivals,
): ChannelRow[] {
  const rows: ChannelRow[] = [];
  for (const name of names) {
    const transcript = transcripts[name];
    if (transcript === undefined) {
      continue;
    }
    const known = arrivals[name] ?? {};
    for (const entry of transcript.entries) {
      rows.push({ name, entry, order: known[entry.key] ?? Number.MAX_SAFE_INTEGER });
    }
  }
  return rows.sort((left, right) => left.order - right.order);
}

function agentHueOf(name: string): Hue {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hues[hash % hues.length] ?? hues[0];
}

export function agentColorOf(name: string): string {
  return `var(--hue-${agentHueOf(name)})`;
}

export function agentInkOf(name: string): string {
  return `var(--hue-${agentHueOf(name)}-soft)`;
}

export interface ChannelMessage {
  key: string;
  name: string;
  text: string;
  principal: boolean;
}

export function channelMessages(rows: readonly ChannelRow[], parent: string): ChannelMessage[] {
  const messages: ChannelMessage[] = [];
  for (const row of rows) {
    const { entry } = row;
    if (entry.kind === "tool" || entry.text.trim() === "") {
      continue;
    }
    messages.push({
      key: `${row.name}:${entry.key}`,
      name: entry.kind === "user" ? entry.author : row.name,
      text: entry.text,
      principal: entry.kind === "assistant" && row.name === parent,
    });
  }
  return messages;
}

const dotColors: Record<SessionStatus, string> = {
  running: "var(--hue-teal)",
  paused: "var(--warn)",
  archived: "var(--di)",
};

export function dotOf(status: SessionStatus): string {
  return dotColors[status];
}
