import type {
  ApprovalAnswer,
  EventFrame,
  InjectedBlock,
  ProviderOutage,
  QuotedReply,
  TodoItem,
  ToolCall,
  ToolMeasures,
} from "./eventFrame";
import type { PlacedTable } from "./replyTable";

export type { ToolState } from "./eventFrame";

export type TurnOutcome = "completed" | "failed" | "interrupted";

export type Entry =
  | {
      kind: "user";
      key: string;
      author: string;
      text: string;
      at: number | null;
      origin: string | null;
      delegated: boolean;
      from: string | null;
      authorId: string | null;
    }
  | ({
      kind: "tool";
      key: string;
      id: string;
      tool: string;
      detail: string;
      label: string;
      state: ToolCall["state"];
      error: string;
      since: number | null;
      endedAt: number | null;
    } & ToolMeasures)
  | {
      kind: "assistant";
      key: string;
      text: string;
      at: number | null;
      done: boolean;
      cost: number;
      outcome: TurnOutcome;
      tables: PlacedTable[];
      quote: QuotedReply | null;
    }
  | {
      kind: "grant";
      key: string;
      id: string;
      subject: string;
      who: string | null;
      origin: string | null;
      at: number | null;
    }
  | ({ kind: "outage"; key: string } & ProviderOutage);

export interface Transcript {
  entries: Entry[];
  activity: string;
  lastSeq: number;
  todos: TodoItem[];
  memoryItems: number | null;
  askedSubjects: Record<string, string>;
  pausedAt: number | null;
}

export function emptyTranscript(): Transcript {
  return {
    entries: [],
    activity: "",
    lastSeq: 0,
    todos: [],
    memoryItems: null,
    askedSubjects: {},
    pausedAt: null,
  };
}

function memoryItemsOf(injected: InjectedBlock[]): number | null {
  return injected.find((block) => block.part === "memory")?.items ?? null;
}

function openAnswer(transcript: Transcript): Extract<Entry, { kind: "assistant" }> | null {
  const last = transcript.entries.at(-1);
  return last?.kind === "assistant" && !last.done ? last : null;
}

function keyOf(seq: number, transcript: Transcript): string {
  return `${seq}:${transcript.entries.length}`;
}

function measuresOf(call: ToolCall): ToolMeasures {
  const { id, tool, detail, label, state, error, at, ...measures } = call;
  return measures;
}

function recordTool(
  transcript: Transcript,
  seq: number,
  call: ToolCall | null,
  observedAt: number | null,
) {
  if (call === null) {
    return;
  }
  const instant = call.at ?? observedAt;
  const known = transcript.entries.find(
    (entry): entry is Extract<Entry, { kind: "tool" }> =>
      entry.kind === "tool" && entry.id === call.id,
  );
  if (known) {
    known.state = call.state;
    known.error = call.error;
    Object.assign(known, measuresOf(call));
    if (call.label !== "") {
      known.tool = call.tool;
      known.detail = call.detail;
      known.label = call.label;
    }
    if (known.endedAt === null && call.state !== "started") {
      known.endedAt = instant;
    }
    return;
  }
  transcript.entries.push({
    kind: "tool",
    key: keyOf(seq, transcript),
    id: call.id,
    tool: call.tool,
    detail: call.detail,
    label: call.label,
    state: call.state,
    error: call.error,
    since: call.state === "started" ? instant : null,
    endedAt: call.state === "started" ? null : instant,
    ...measuresOf(call),
  });
}

export function daemonInstantOf(frame: EventFrame): number | null {
  if (!("toolCall" in frame) || frame.toolCall === null) {
    return null;
  }
  return frame.toolCall.at;
}

function appendChunk(
  transcript: Transcript,
  seq: number,
  { text, table, quote }: Pick<Extract<EventFrame, { t: "chunk" }>, "text" | "table" | "quote">,
  at: number | null,
) {
  const answer = openAnswer(transcript);
  if (answer) {
    answer.text += text;
    answer.quote ??= quote;
    if (table !== null) {
      answer.tables.push({ offset: answer.text.length, table });
    }
    return;
  }
  transcript.entries.push({
    kind: "assistant",
    key: keyOf(seq, transcript),
    text,
    at,
    done: false,
    cost: 0,
    outcome: "completed",
    tables: table === null ? [] : [{ offset: text.length, table }],
    quote,
  });
}

function closeTurn(
  transcript: Transcript,
  seq: number,
  reply: { text: string; cost: number; outcome: TurnOutcome },
  at: number | null,
) {
  const answer = openAnswer(transcript);
  const text = reply.text !== "" ? reply.text : (answer?.text ?? "");
  if (answer) {
    transcript.entries.pop();
  }
  transcript.entries.push({
    kind: "assistant",
    key: answer?.key ?? keyOf(seq, transcript),
    text,
    at: answer?.at ?? at,
    done: true,
    cost: reply.cost,
    outcome: reply.outcome,
    tables: answer?.tables ?? [],
    quote: answer?.quote ?? null,
  });
  transcript.activity = "";
}

function dropOpenAnswer(transcript: Transcript) {
  if (openAnswer(transcript)) {
    transcript.entries.pop();
  }
}

const grantingAnswers: readonly (ApprovalAnswer | null)[] = ["allow", "once", "always"];

function recordGrant(
  transcript: Transcript,
  frame: Extract<EventFrame, { t: "approval_answered" }>,
) {
  const id = frame.value;
  const subject = id === null ? undefined : transcript.askedSubjects[id];
  if (id === null || subject === undefined) {
    return;
  }
  delete transcript.askedSubjects[id];
  if (!grantingAnswers.includes(frame.answer)) {
    return;
  }
  transcript.entries.push({
    kind: "grant",
    key: keyOf(frame.seq, transcript),
    id,
    subject,
    who: frame.who,
    origin: frame.origin,
    at: frame.atMs,
  });
}

export function foldEvent(
  transcript: Transcript,
  frame: EventFrame,
  observedAt: number | null = null,
): boolean {
  if (frame.seq > 0 && frame.seq <= transcript.lastSeq) {
    return false;
  }
  transcript.lastSeq = Math.max(transcript.lastSeq, frame.seq);
  applyEvent(transcript, frame, observedAt);
  return true;
}

function applyEvent(transcript: Transcript, frame: EventFrame, observedAt: number | null) {
  switch (frame.t) {
    case "human":
      transcript.pausedAt = null;
      transcript.entries.push({
        kind: "user",
        key: keyOf(frame.seq, transcript),
        author: frame.who,
        text: frame.text,
        at: frame.atMs,
        origin: frame.origin,
        delegated: frame.delegated,
        from: frame.from,
        authorId: frame.authorId,
      });
      break;
    case "status":
      transcript.activity = frame.text;
      transcript.pausedAt = null;
      recordTool(transcript, frame.seq, frame.toolCall, observedAt);
      if (frame.outage !== null) {
        transcript.entries.push({
          kind: "outage",
          key: keyOf(frame.seq, transcript),
          ...frame.outage,
        });
      }
      break;
    case "paused":
      transcript.pausedAt = frame.atMs;
      break;
    case "tool_done":
      recordTool(transcript, frame.seq, frame.toolCall, observedAt);
      break;
    case "thinking":
      transcript.activity = frame.text;
      break;
    case "chunk":
      appendChunk(transcript, frame.seq, frame, frame.atMs);
      break;
    case "reset":
      dropOpenAnswer(transcript);
      break;
    case "reply":
      if (frame.done) {
        closeTurn(
          transcript,
          frame.seq,
          {
            text: frame.text,
            cost: frame.cost,
            outcome: frame.outcome ?? "completed",
          },
          frame.atMs,
        );
        transcript.memoryItems = memoryItemsOf(frame.injected);
      }
      break;
    case "todos":
      transcript.todos = frame.todos;
      break;
    case "approval_subject":
      if (frame.value !== null && frame.text !== "") {
        transcript.askedSubjects[frame.value] = frame.text;
      }
      break;
    case "approval_answered":
      recordGrant(transcript, frame);
      break;
    default:
      break;
  }
}

export function isTurnRunning(transcript: Transcript): boolean {
  const last = transcript.entries.at(-1);
  return (
    transcript.pausedAt === null && last !== undefined && !(last.kind === "assistant" && last.done)
  );
}
