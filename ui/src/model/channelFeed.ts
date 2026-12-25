import type { ChannelRow } from "./channel";
import type { Entry } from "./events";
import { messageParts } from "./mentions";
import { startOfDay } from "./time";
import type { ToolEntry } from "./transcript";

export type Speaker = "principal" | "agent" | "human";

export interface Voice {
  name: string;
  speaker: Speaker;
}

export interface Cast {
  parent: string;
  principal: string;
  vendor: string;
  agents: ReadonlySet<string>;
}

export interface Quote extends Voice {
  text: string;
}

export interface ChannelMessage extends Voice {
  kind: "message";
  key: string;
  text: string;
  at: number | null;
  quote: Quote | null;
}

export interface ChannelTools {
  kind: "tools";
  key: string;
  name: string;
  tools: ToolEntry[];
}

export type ChannelItem = ChannelMessage | ChannelTools;

type UserEntry = Extract<Entry, { kind: "user" }>;

interface Turn {
  briefed: boolean;
  quotable: UserEntry | null;
}

type RowFilter = (row: ChannelRow, brief: boolean) => boolean;

function sameName(left: string, right: string): boolean {
  return left.toLocaleLowerCase() === right.toLocaleLowerCase();
}

export function voiceOf(name: string, cast: Cast): Voice {
  if (
    name === cast.parent ||
    sameName(name, cast.principal) ||
    (cast.vendor !== "" && sameName(name, cast.vendor))
  ) {
    return { name: cast.principal, speaker: "principal" };
  }
  return { name, speaker: cast.agents.has(name) ? "agent" : "human" };
}

function mentionedVoices(text: string, cast: Cast): Voice[] {
  return messageParts(text).flatMap((part) =>
    part.kind === "mention" ? [voiceOf(part.name, cast)] : [],
  );
}

function withoutAddress(text: string, addressee: Voice, cast: Cast): string {
  const [first] = messageParts(text);
  return first?.kind === "mention" && voiceOf(first.name, cast).name === addressee.name
    ? text.slice(first.text.length).trimStart()
    : text;
}

function quoteOf(prompt: UserEntry | null, replier: Voice, cast: Cast): Quote | null {
  if (
    prompt === null ||
    !mentionedVoices(prompt.text, cast).some((voice) => voice.name === replier.name)
  ) {
    return null;
  }
  return { ...voiceOf(prompt.author, cast), text: withoutAddress(prompt.text, replier, cast) };
}

function pushTool(items: ChannelItem[], key: string, name: string, tool: ToolEntry) {
  const last = items.at(-1);
  if (last?.kind === "tools" && last.name === name) {
    last.tools.push(tool);
  } else {
    items.push({ kind: "tools", key, name, tools: [tool] });
  }
}

const sameSendingMs = 5_000;

function isSameSending(last: ChannelItem | undefined, voice: Voice, entry: UserEntry): boolean {
  return (
    last?.kind === "message" &&
    last.name === voice.name &&
    last.text === entry.text &&
    last.at !== null &&
    entry.at !== null &&
    Math.abs(entry.at - last.at) < sameSendingMs
  );
}

export function channelItems(
  rows: readonly ChannelRow[],
  cast: Cast,
  shows: RowFilter = () => true,
): ChannelItem[] {
  const items: ChannelItem[] = [];
  const turns = new Map<string, Turn>();
  for (const row of rows) {
    const { name, entry } = row;
    const turn = turns.get(name) ?? { briefed: false, quotable: null };
    const brief = entry.kind === "user" && !turn.briefed;
    const shown = shows(row, brief);
    const key = `${name}:${entry.key}`;
    if (entry.kind === "tool") {
      if (shown) {
        pushTool(items, key, name, entry);
      }
      continue;
    }
    if (entry.kind === "user") {
      turns.set(name, { briefed: true, quotable: shown && !brief ? entry : null });
    } else {
      turns.set(name, { ...turn, quotable: null });
    }
    if (!shown || entry.text.trim() === "") {
      continue;
    }
    const voice = voiceOf(entry.kind === "user" ? entry.author : name, cast);
    if (entry.kind === "user" && isSameSending(items.at(-1), voice, entry)) {
      continue;
    }
    items.push({
      kind: "message",
      key,
      ...voice,
      text: entry.text,
      at: entry.at,
      quote: entry.kind === "user" ? null : quoteOf(turn.quotable, voice, cast),
    });
  }
  return items;
}

function openToolRows(rows: readonly ChannelRow[]): ReadonlySet<ChannelRow> {
  const open = new Map<string, ChannelRow[]>();
  for (const row of rows) {
    const { entry, name } = row;
    if (entry.kind === "tool") {
      open.set(name, [...(open.get(name) ?? []), row]);
    } else if (entry.kind === "user" || entry.done) {
      open.delete(name);
    }
  }
  return new Set([...open.values()].flat());
}

function isHumanMessage({ entry }: ChannelRow, cast: Cast): boolean {
  return entry.kind === "user" && voiceOf(entry.author, cast).speaker === "human";
}

export function backstageItems(rows: readonly ChannelRow[], cast: Cast): ChannelItem[] {
  const open = openToolRows(rows);
  return channelItems(rows, cast, (row, brief) => {
    if (row.name === cast.parent) {
      return row.entry.kind === "assistant" || (!brief && isHumanMessage(row, cast));
    }
    return row.entry.kind === "tool" ? open.has(row) : !brief;
  });
}

export function writingNames(
  names: readonly string[],
  rows: readonly ChannelRow[],
  isWorking: (name: string) => boolean,
): string[] {
  const latestPrompt = new Map<string, number>();
  rows.forEach(({ name, entry }, index) => {
    if (entry.kind === "user") {
      latestPrompt.set(name, index);
    }
  });
  return names
    .filter(isWorking)
    .sort((left, right) => (latestPrompt.get(right) ?? -1) - (latestPrompt.get(left) ?? -1));
}

export function isFirstOfDay(items: readonly ChannelItem[], index: number): boolean {
  const item = items[index];
  if (item?.kind !== "message" || item.at === null) {
    return false;
  }
  const day = startOfDay(new Date(item.at));
  return !items
    .slice(0, index)
    .some(
      (earlier) =>
        earlier.kind === "message" &&
        earlier.at !== null &&
        startOfDay(new Date(earlier.at)) === day,
    );
}

export function recipientsOf(text: string, cast: Cast, fallback: string): string[] {
  const named = mentionedVoices(text, cast)
    .filter((voice) => voice.speaker !== "human")
    .map((voice) => (voice.speaker === "principal" ? cast.parent : voice.name));
  return named.length === 0 ? [fallback] : [...new Set(named)];
}

export interface HumanPresence {
  name: string;
  origins: (string | null)[];
}

export function humansOf(rows: readonly ChannelRow[], cast: Cast): HumanPresence[] {
  const origins = new Map<string, Set<string | null>>();
  for (const row of rows) {
    if (row.entry.kind === "user" && isHumanMessage(row, cast)) {
      const known = origins.get(row.entry.author) ?? new Set();
      origins.set(row.entry.author, known.add(row.entry.origin));
    }
  }
  return [...origins].map(([name, seen]) => ({ name, origins: [...seen] }));
}
