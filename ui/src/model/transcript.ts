import type { Entry } from "./events";

export type ToolEntry = Extract<Entry, { kind: "tool" }>;
export type ReplyEntry = Extract<Entry, { kind: "assistant" }>;
export type UserEntry = Extract<Entry, { kind: "user" }>;

export interface StepsItem {
  kind: "steps";
  key: string;
  entries: ToolEntry[];
}

export type TurnItem = StepsItem | { kind: "reply"; key: string; entry: ReplyEntry };

export type Block =
  | { kind: "user"; key: string; entry: UserEntry }
  | { kind: "agent"; key: string; items: TurnItem[] };

function lastBlock(blocks: Block[]): Block | undefined {
  return blocks.at(-1);
}

function agentItems(blocks: Block[], key: string): TurnItem[] {
  const current = lastBlock(blocks);
  if (current?.kind === "agent") {
    return current.items;
  }
  const items: TurnItem[] = [];
  blocks.push({ kind: "agent", key, items });
  return items;
}

function pushTool(items: TurnItem[], entry: ToolEntry) {
  const current = items.at(-1);
  if (current?.kind === "steps") {
    current.entries.push(entry);
    return;
  }
  items.push({ kind: "steps", key: entry.key, entries: [entry] });
}

export function groupTranscript(entries: Entry[]): Block[] {
  const blocks: Block[] = [];
  for (const entry of entries) {
    if (entry.kind === "user") {
      blocks.push({ kind: "user", key: entry.key, entry });
    } else if (entry.kind === "tool") {
      pushTool(agentItems(blocks, entry.key), entry);
    } else {
      agentItems(blocks, entry.key).push({ kind: "reply", key: entry.key, entry });
    }
  }
  return blocks;
}

export function activeStep(items: TurnItem[], running: boolean): ToolEntry | null {
  if (!running) {
    return null;
  }
  const started = items
    .flatMap((item) => (item.kind === "steps" ? item.entries : []))
    .filter((entry) => entry.state === "started");
  return started.at(-1) ?? null;
}

function subjectsOf(entry: ToolEntry): string[] {
  return entry.paths ?? [entry.detail];
}

export interface StepRun {
  key: string;
  entries: ToolEntry[];
  subjects: string[];
}

function foldsInto(run: StepRun, entry: ToolEntry, folds: (tool: string) => boolean): boolean {
  return (
    folds(entry.tool) &&
    entry.state === "succeeded" &&
    run.entries.every((known) => known.tool === entry.tool && known.state === "succeeded")
  );
}

export function stepRuns(
  entries: readonly ToolEntry[],
  folds: (tool: string) => boolean,
): StepRun[] {
  const runs: StepRun[] = [];
  for (const entry of entries) {
    const current = runs.at(-1);
    if (current !== undefined && foldsInto(current, entry, folds)) {
      current.entries.push(entry);
      current.subjects = [...new Set([...current.subjects, ...subjectsOf(entry)])];
    } else {
      runs.push({ key: entry.key, entries: [entry], subjects: subjectsOf(entry) });
    }
  }
  return runs;
}

export function stepCount(items: TurnItem[]): number {
  return items.reduce(
    (total, item) => total + (item.kind === "steps" ? item.entries.length : 0),
    0,
  );
}

export function finishedSpanMs(entry: ToolEntry): number | null {
  if (entry.since === null || entry.endedAt === null) {
    return null;
  }
  return Math.max(0, entry.endedAt - entry.since);
}

export interface StepsSpan {
  milliseconds: number;
  running: boolean;
}

export function stepsSpan(items: TurnItem[]): StepsSpan | null {
  const entries = items.flatMap((item) => (item.kind === "steps" ? item.entries : []));
  const spans = entries.map(finishedSpanMs).filter((span): span is number => span !== null);
  const running = entries.some((entry) => entry.since !== null && entry.endedAt === null);
  if (spans.length === 0 && !running) {
    return null;
  }
  return {
    milliseconds: spans.reduce((total, span) => total + span, 0),
    running,
  };
}

export function runningSpanMs(entry: ToolEntry, now: number | null): number | null {
  return entry.since === null || now === null ? null : Math.max(0, now - entry.since);
}

export function withoutAwaitedTool(
  entries: Entry[],
  awaited: { tool: string; subject: string } | null,
): Entry[] {
  const last = entries.at(-1);
  const awaitedLast =
    awaited !== null &&
    last?.kind === "tool" &&
    last.state === "started" &&
    last.tool === awaited.tool &&
    last.detail === awaited.subject;
  return awaitedLast ? entries.slice(0, -1) : entries;
}
