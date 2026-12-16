import type { Entry, Transcript } from "./events";
import type { SessionStatus } from "./sessions";

export interface ChannelRow {
  name: string;
  entry: Entry;
  order: number;
}

export type Arrivals = Record<string, Record<string, number> | undefined>;

const agentColors = ["#c4b5fd", "#5eead4", "#fca5a5", "#fbbf24", "#60a5fa", "#f9a8d4"] as const;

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

export function agentColorOf(name: string): string {
  let hash = 0;
  for (const char of name) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return agentColors[hash % agentColors.length] ?? agentColors[0];
}

export interface ChannelMessage {
  key: string;
  name: string;
  text: string;
  claude: boolean;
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
      claude: entry.kind === "assistant" && row.name === parent,
    });
  }
  return messages;
}

const dotColors: Record<SessionStatus, string> = {
  running: "#5eead4",
  paused: "#fbbf24",
  archived: "#525252",
};

export function dotOf(status: SessionStatus): string {
  return dotColors[status];
}
