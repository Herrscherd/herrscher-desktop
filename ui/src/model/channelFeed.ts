import type { ChannelRow } from "./channel";
import type { Entry } from "./events";
import { messageParts } from "./mentions";
import { startOfDay } from "./time";
import type { ReplyEntry, ToolEntry } from "./transcript";

export type Speaker = "principal" | "agent" | "human" | "relay";

export interface Voice {
  name: string;
  speaker: Speaker;
}

export interface Cast {
  parent: string;
  principal: string;
  vendor: string;
  operator: string;
  launchers: ReadonlyMap<string, string>;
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

interface Prompt {
  voice: Voice;
  text: string;
}

interface Turn {
  briefed: boolean;
  quotable: Prompt | null;
}

type RowFilter = (row: ChannelRow, brief: boolean) => boolean;

function sameName(left: string, right: string): boolean {
  return left.toLocaleLowerCase() === right.toLocaleLowerCase();
}

export function sessionVoice(name: string, cast: Cast): Voice {
  return name === cast.parent
    ? { name: cast.principal, speaker: "principal" }
    : { name, speaker: "agent" };
}

export function mentionVoice(name: string, cast: Cast): Voice {
  if (name === cast.parent || cast.launchers.has(name)) {
    return sessionVoice(name, cast);
  }
  if (sameName(name, cast.principal) || (cast.vendor !== "" && sameName(name, cast.vendor))) {
    return sessionVoice(cast.parent, cast);
  }
  return { name, speaker: "human" };
}

export const localAuthor = "you";

const handoffAuthor = "handoff";
const seedAuthor = "seed";
const relayVoice: Voice = { name: "", speaker: "relay" };

function operatorName(cast: Cast): string {
  return cast.operator === "" ? localAuthor : cast.operator;
}

function personVoice({ author, origin }: UserEntry, cast: Cast): Voice {
  const isOperator = origin === null && (author === localAuthor || author === seedAuthor);
  return { name: isOperator ? operatorName(cast) : author, speaker: "human" };
}

function senderOf(session: string, entry: UserEntry, cast: Cast): string | null {
  const { author, delegated, from } = entry;
  if (from !== null) {
    return from;
  }
  if (author === cast.parent || cast.launchers.has(author)) {
    return author;
  }
  return delegated ? (cast.launchers.get(session) ?? null) : null;
}

function authorVoice(session: string, entry: UserEntry, cast: Cast): Voice {
  if (entry.authorId !== null || entry.origin !== null) {
    return personVoice(entry, cast);
  }
  const sender = senderOf(session, entry, cast);
  if (sender !== null) {
    return sessionVoice(sender, cast);
  }
  return entry.author === handoffAuthor ? relayVoice : personVoice(entry, cast);
}

function identityOf(voice: Voice, entry: UserEntry): string {
  return entry.authorId === null ? `name:${voice.name}` : `id:${entry.authorId}`;
}

function isAssignment(entry: UserEntry, voice: Voice): boolean {
  return entry.delegated || (voice.speaker === "human" && entry.author !== seedAuthor);
}

function mentionedVoices(text: string, cast: Cast): Voice[] {
  return messageParts(text).flatMap((part) =>
    part.kind === "mention" ? [mentionVoice(part.name, cast)] : [],
  );
}

function withoutAddress(text: string, addressee: Voice, cast: Cast): string {
  const [first] = messageParts(text);
  return first?.kind === "mention" && mentionVoice(first.name, cast).name === addressee.name
    ? text.slice(first.text.length).trimStart()
    : text;
}

function quoteOf(prompt: Prompt | null, replier: Voice, cast: Cast): Quote | null {
  if (
    prompt === null ||
    !mentionedVoices(prompt.text, cast).some((voice) => voice.name === replier.name)
  ) {
    return null;
  }
  return { ...prompt.voice, text: withoutAddress(prompt.text, replier, cast) };
}

function replyQuoteOf(entry: ReplyEntry, prompt: Prompt | null, replier: Voice, cast: Cast) {
  return entry.quote === null
    ? quoteOf(prompt, replier, cast)
    : { ...mentionVoice(entry.quote.who, cast), text: entry.quote.text };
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

interface Sending {
  at: number;
  recipients: Set<string>;
}

class Sendings {
  readonly #sent = new Map<string, Sending[]>();

  joins(recipient: string, voice: Voice, entry: UserEntry): boolean {
    const at = entry.at;
    if (at === null || voice.speaker === "relay") {
      return false;
    }
    const words = [voice.speaker, identityOf(voice, entry), entry.origin ?? "", entry.text].join(
      "\n",
    );
    const known = this.#sent.get(words) ?? [];
    const same = known.find(
      (sending) => Math.abs(at - sending.at) < sameSendingMs && !sending.recipients.has(recipient),
    );
    if (same === undefined) {
      this.#sent.set(words, [...known, { at, recipients: new Set([recipient]) }]);
      return false;
    }
    same.recipients.add(recipient);
    return true;
  }
}

export function channelItems(
  rows: readonly ChannelRow[],
  cast: Cast,
  shows: RowFilter = () => true,
): ChannelItem[] {
  const items: ChannelItem[] = [];
  const turns = new Map<string, Turn>();
  const sendings = new Sendings();
  for (const row of rows) {
    const { name, entry } = row;
    if (entry.kind === "grant" || entry.kind === "outage") {
      continue;
    }
    const turn = turns.get(name) ?? { briefed: false, quotable: null };
    const voice = entry.kind === "user" ? authorVoice(name, entry, cast) : sessionVoice(name, cast);
    const brief = entry.kind === "user" && !turn.briefed && isAssignment(entry, voice);
    const shown = shows(row, brief);
    const key = `${name}:${entry.key}`;
    if (entry.kind === "tool") {
      if (shown) {
        pushTool(items, key, name, entry);
      }
      continue;
    }
    turns.set(name, {
      briefed: turn.briefed || entry.kind === "user",
      quotable: entry.kind === "user" && shown && !brief ? { voice, text: entry.text } : null,
    });
    if (!shown || entry.text.trim() === "") {
      continue;
    }
    if (entry.kind === "user" && sendings.joins(name, voice, entry)) {
      continue;
    }
    items.push({
      kind: "message",
      key,
      ...voice,
      text: entry.text,
      at: entry.at,
      quote: entry.kind === "user" ? null : replyQuoteOf(entry, turn.quotable, voice, cast),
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
    } else if (entry.kind === "user" || (entry.kind === "assistant" && entry.done)) {
      open.delete(name);
    }
  }
  return new Set([...open.values()].flat());
}

export function backstageItems(rows: readonly ChannelRow[], cast: Cast): ChannelItem[] {
  const open = openToolRows(rows);
  return channelItems(rows, cast, (row, brief) => {
    if (row.entry.kind === "tool") {
      return row.name !== cast.parent && open.has(row);
    }
    return !brief;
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

export function firstOfDayKeys(items: readonly ChannelItem[]): ReadonlySet<string> {
  const firsts = new Map<number, string>();
  for (const item of items) {
    if (item.kind !== "message" || item.at === null) {
      continue;
    }
    const day = startOfDay(new Date(item.at));
    if (!firsts.has(day)) {
      firsts.set(day, item.key);
    }
  }
  return new Set(firsts.values());
}

export function recipientsOf(text: string, cast: Cast, fallback: string): string[] {
  const named = mentionedVoices(text, cast)
    .filter((voice) => voice.speaker !== "human")
    .map((voice) => (voice.speaker === "principal" ? cast.parent : voice.name));
  return named.length === 0 ? [fallback] : [...new Set(named)];
}

export interface HumanPresence {
  key: string;
  name: string;
  onApp: boolean;
  gateways: string[];
}

export function humansOf(rows: readonly ChannelRow[], cast: Cast): HumanPresence[] {
  const humans = new Map<string, HumanPresence>();
  for (const { name: session, entry } of rows) {
    if (entry.kind !== "user") {
      continue;
    }
    const voice = authorVoice(session, entry, cast);
    if (voice.speaker !== "human") {
      continue;
    }
    const { name } = voice;
    const key = identityOf(voice, entry);
    const human = humans.get(key) ?? {
      key,
      name,
      onApp: entry.authorId === null && name === operatorName(cast),
      gateways: [],
    };
    humans.set(key, human);
    if (entry.origin === null) {
      human.onApp = true;
    } else if (!human.gateways.includes(entry.origin)) {
      human.gateways.push(entry.origin);
    }
  }
  return [...humans.values()];
}
