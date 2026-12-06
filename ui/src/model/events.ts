import type { EventFrame, TodoItem, ToolCall } from "./eventFrame";

export type { ToolState } from "./eventFrame";

export type TurnOutcome = "completed" | "failed" | "interrupted";

export type Entry =
  | { kind: "user"; key: string; author: string; text: string }
  | {
      kind: "tool";
      key: string;
      id: string;
      tool: string;
      detail: string;
      label: string;
      state: ToolCall["state"];
      error: string;
      since: number | null;
    }
  | {
      kind: "assistant";
      key: string;
      text: string;
      done: boolean;
      cost: number;
      outcome: TurnOutcome;
    };

export interface Transcript {
  entries: Entry[];
  activity: string;
  lastSeq: number;
  turn: { since: number | null } | null;
  todos: TodoItem[];
}

const turnOpeningFrames: ReadonlySet<EventFrame["t"]> = new Set([
  "human",
  "status",
  "thinking",
  "chunk",
  "tool_done",
  "reset",
]);

export function emptyTranscript(): Transcript {
  return { entries: [], activity: "", lastSeq: 0, turn: null, todos: [] };
}

function openAnswer(transcript: Transcript): Extract<Entry, { kind: "assistant" }> | null {
  const last = transcript.entries.at(-1);
  return last?.kind === "assistant" && !last.done ? last : null;
}

function keyOf(seq: number, transcript: Transcript): string {
  return `${seq}:${transcript.entries.length}`;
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
  const known = transcript.entries.find(
    (entry): entry is Extract<Entry, { kind: "tool" }> =>
      entry.kind === "tool" && entry.id === call.id,
  );
  if (known) {
    known.state = call.state;
    known.error = call.error;
    if (call.label !== "") {
      known.tool = call.tool;
      known.detail = call.detail;
      known.label = call.label;
    }
    return;
  }
  transcript.entries.push({
    kind: "tool",
    key: keyOf(seq, transcript),
    ...call,
    since: observedAt,
  });
}

function appendChunk(transcript: Transcript, seq: number, text: string) {
  const answer = openAnswer(transcript);
  if (answer) {
    answer.text += text;
    return;
  }
  transcript.entries.push({
    kind: "assistant",
    key: keyOf(seq, transcript),
    text,
    done: false,
    cost: 0,
    outcome: "completed",
  });
}

function closeTurn(
  transcript: Transcript,
  seq: number,
  reply: { text: string; cost: number; outcome: TurnOutcome },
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
    done: true,
    cost: reply.cost,
    outcome: reply.outcome,
  });
  transcript.activity = "";
}

function dropOpenAnswer(transcript: Transcript) {
  if (openAnswer(transcript)) {
    transcript.entries.pop();
  }
}

function trackTurn(transcript: Transcript, frame: EventFrame, observedAt: number | null) {
  if (frame.t === "reply" && frame.done) {
    transcript.turn = null;
  } else if (transcript.turn === null && turnOpeningFrames.has(frame.t)) {
    transcript.turn = { since: observedAt };
  }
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
  trackTurn(transcript, frame, observedAt);
  applyEvent(transcript, frame, observedAt);
  return true;
}

export function turnElapsed(transcript: Transcript, now: number): number | null {
  const turn = transcript.turn;
  if (turn === null || turn.since === null || !isTurnRunning(transcript)) {
    return null;
  }
  return Math.max(0, now - turn.since);
}

function applyEvent(transcript: Transcript, frame: EventFrame, observedAt: number | null) {
  switch (frame.t) {
    case "human":
      transcript.entries.push({
        kind: "user",
        key: keyOf(frame.seq, transcript),
        author: frame.who,
        text: frame.text,
      });
      break;
    case "status":
      transcript.activity = frame.text;
      recordTool(transcript, frame.seq, frame.toolCall, observedAt);
      break;
    case "tool_done":
      recordTool(transcript, frame.seq, frame.toolCall, observedAt);
      break;
    case "thinking":
      transcript.activity = frame.text;
      break;
    case "chunk":
      appendChunk(transcript, frame.seq, frame.text);
      break;
    case "reset":
      dropOpenAnswer(transcript);
      break;
    case "reply":
      if (frame.done) {
        closeTurn(transcript, frame.seq, {
          text: frame.text,
          cost: frame.cost,
          outcome: frame.outcome ?? "completed",
        });
      }
      break;
    case "todos":
      transcript.todos = frame.todos;
      break;
    default:
      break;
  }
}

export function isTurnRunning(transcript: Transcript): boolean {
  const last = transcript.entries.at(-1);
  return last !== undefined && !(last.kind === "assistant" && last.done);
}
