export type ToolState = "started" | "succeeded" | "failed";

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
      state: ToolState;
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
}

export interface WireEvent {
  type: string;
  session: string;
  seq: number;
  who: string;
  text: string;
  done: boolean;
  outcome: TurnOutcome;
  cost: number;
  toolCall: ToolCall | null;
}

interface ToolCall {
  id: string;
  tool: string;
  detail: string;
  label: string;
  state: ToolState;
  error: string;
}

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(fields: Fields, key: string): string {
  const value = fields[key];
  return typeof value === "string" ? value : "";
}

function figure(fields: Fields, key: string): number {
  const value = fields[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseOutcome(value: unknown): TurnOutcome {
  return value === "failed" || value === "interrupted" ? value : "completed";
}

function parseToolState(value: unknown): ToolState | null {
  return value === "started" || value === "succeeded" || value === "failed" ? value : null;
}

function parseToolCall(value: unknown): WireEvent["toolCall"] {
  if (!isFields(value)) {
    return null;
  }
  const id = field(value, "id");
  const state = parseToolState(value.state);
  if (id === "" || state === null) {
    return null;
  }
  const tool = field(value, "tool");
  const detail = field(value, "detail");
  const label = [tool, detail].filter((part) => part !== "").join(" ");
  return { id, tool, detail, label, state, error: field(value, "error") };
}

export function parseEvent(line: string): WireEvent | null {
  let decoded: unknown;
  try {
    decoded = JSON.parse(line);
  } catch {
    return null;
  }
  if (!isFields(decoded) || field(decoded, "t") === "") {
    return null;
  }
  return {
    type: field(decoded, "t"),
    session: field(decoded, "session"),
    seq: figure(decoded, "seq"),
    who: field(decoded, "who"),
    text: field(decoded, "text"),
    done: decoded.done === true,
    outcome: parseOutcome(decoded.outcome),
    cost: figure(decoded, "cost"),
    toolCall: parseToolCall(decoded.tool_call),
  };
}

export function emptyTranscript(): Transcript {
  return { entries: [], activity: "", lastSeq: 0, turn: null };
}

function openAnswer(transcript: Transcript): Extract<Entry, { kind: "assistant" }> | null {
  const last = transcript.entries.at(-1);
  return last?.kind === "assistant" && !last.done ? last : null;
}

function keyOf(event: WireEvent, transcript: Transcript): string {
  return `${event.seq}:${transcript.entries.length}`;
}

function recordTool(transcript: Transcript, event: WireEvent, observedAt: number | null) {
  const call = event.toolCall;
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
    key: keyOf(event, transcript),
    ...call,
    since: observedAt,
  });
}

function appendChunk(transcript: Transcript, event: WireEvent) {
  const answer = openAnswer(transcript);
  if (answer) {
    answer.text += event.text;
    return;
  }
  transcript.entries.push({
    kind: "assistant",
    key: keyOf(event, transcript),
    text: event.text,
    done: false,
    cost: 0,
    outcome: "completed",
  });
}

function closeTurn(transcript: Transcript, event: WireEvent) {
  const answer = openAnswer(transcript);
  const text = event.text !== "" ? event.text : (answer?.text ?? "");
  if (answer) {
    transcript.entries.pop();
  }
  transcript.entries.push({
    kind: "assistant",
    key: answer?.key ?? keyOf(event, transcript),
    text,
    done: true,
    cost: event.cost,
    outcome: event.outcome,
  });
  transcript.activity = "";
}

function dropOpenAnswer(transcript: Transcript) {
  if (openAnswer(transcript)) {
    transcript.entries.pop();
  }
}

function trackTurn(transcript: Transcript, event: WireEvent, observedAt: number | null) {
  if (event.type === "reply" && event.done) {
    transcript.turn = null;
  } else if (transcript.turn === null && event.type !== "reply") {
    transcript.turn = { since: observedAt };
  }
}

export function foldEvent(
  transcript: Transcript,
  event: WireEvent,
  observedAt: number | null = null,
): boolean {
  if (event.seq > 0 && event.seq <= transcript.lastSeq) {
    return false;
  }
  transcript.lastSeq = Math.max(transcript.lastSeq, event.seq);
  trackTurn(transcript, event, observedAt);
  applyEvent(transcript, event, observedAt);
  return true;
}

export function turnElapsed(transcript: Transcript, now: number): number | null {
  const turn = transcript.turn;
  if (turn === null || turn.since === null || !isTurnRunning(transcript)) {
    return null;
  }
  return Math.max(0, now - turn.since);
}

function applyEvent(transcript: Transcript, event: WireEvent, observedAt: number | null) {
  switch (event.type) {
    case "human":
      transcript.entries.push({
        kind: "user",
        key: keyOf(event, transcript),
        author: event.who,
        text: event.text,
      });
      break;
    case "status":
      transcript.activity = event.text;
      recordTool(transcript, event, observedAt);
      break;
    case "tool_done":
      recordTool(transcript, event, observedAt);
      break;
    case "thinking":
      transcript.activity = event.text;
      break;
    case "chunk":
      appendChunk(transcript, event);
      break;
    case "reset":
      dropOpenAnswer(transcript);
      break;
    case "reply":
      if (event.done) {
        closeTurn(transcript, event);
      }
      break;
  }
}

export function isTurnRunning(transcript: Transcript): boolean {
  const last = transcript.entries.at(-1);
  return last !== undefined && !(last.kind === "assistant" && last.done);
}
