import { type Notice, noticeOfRow } from "./health";

export const PROTOCOL_VERSION = 2;

export const SCHEMA_EVENT_TYPES = [
  "chunk",
  "thinking",
  "status",
  "tool_done",
  "todos",
  "subagent",
  "reset",
  "reply",
  "abandoned",
  "closed",
  "notice",
  "project",
  "backend_notice",
  "input",
  "human",
  "paused",
  "interrupt",
  "pick",
  "language",
  "menu",
  "approval",
  "approval_risk",
  "approval_subject",
  "approval_answered",
  "compaction_started",
  "compaction_done",
  "compaction_failed",
  "outbound_files",
  "gap",
  "caught_up",
  "error",
] as const;

export const DAEMON_EVENT_TYPES = ["approval_answer", "approval_ask"] as const;

export const EVENT_TYPES = [...SCHEMA_EVENT_TYPES, ...DAEMON_EVENT_TYPES] as const;

export type EventType = (typeof EVENT_TYPES)[number];

const TOOL_STATES = ["started", "succeeded", "failed"] as const;
const TURN_OUTCOMES = ["failed", "interrupted"] as const;
const TRIGGERS = ["manual", "automatic"] as const;
const APPROVAL_ANSWERS = ["allow", "deny", "expired", "ended"] as const;
const APPROVAL_RISKS = ["low", "medium", "high"] as const;
const GAP_VALUES = ["expired", "dropped"] as const;
const CAUGHT_UP_STATES = ["idle", "running", "empty"] as const;
const CURSOR_ERRORS = ["malformed_cursor"] as const;
const CLOSED_VALUES = ["renamed"] as const;

export type ToolState = (typeof TOOL_STATES)[number];
export type TurnOutcome = (typeof TURN_OUTCOMES)[number];
export type CompactTrigger = (typeof TRIGGERS)[number];
export type ApprovalAnswer = (typeof APPROVAL_ANSWERS)[number];
export type ApprovalRisk = (typeof APPROVAL_RISKS)[number];

export interface ToolCall {
  id: string;
  tool: string;
  detail: string;
  label: string;
  state: ToolState;
  error: string;
  at: number | null;
}

export interface TodoItem {
  text: string;
  state: string;
}

export interface Subagent {
  id: string;
  name: string;
  kind: string;
  state: string;
}

export interface MenuOption {
  label: string;
  value: string;
}

export interface MenuPayload {
  prompt: string;
  options: MenuOption[];
}

export interface OutboundFile {
  name: string;
  contentType: string;
}

export interface InjectedBlock {
  part: string;
  tokens: number;
  items: number | null;
}

interface Envelope {
  protocol: number | null;
  session: string;
  seq: number;
  atMs: number | null;
}

type Frame<T extends EventType, Payload extends object = object> = Envelope & {
  t: T;
} & Payload;

export type EventFrame =
  | Frame<"chunk", { text: string }>
  | Frame<"thinking", { text: string }>
  | Frame<"status", { text: string; toolCall: ToolCall | null }>
  | Frame<"tool_done", { toolCall: ToolCall | null }>
  | Frame<"todos", { todos: TodoItem[] }>
  | Frame<"subagent", { subagent: Subagent | null }>
  | Frame<"reset">
  | Frame<
      "reply",
      {
        text: string;
        done: boolean;
        outcome: TurnOutcome | null;
        cost: number;
        injected: InjectedBlock[];
      }
    >
  | Frame<"abandoned">
  | Frame<"closed", { value: (typeof CLOSED_VALUES)[number] | null }>
  | Frame<"notice", { value: string | null; notice: Notice | null }>
  | Frame<"project", { project: string | null }>
  | Frame<"backend_notice", { value: string | null }>
  | Frame<"input", { value: string | null }>
  | Frame<
      "human",
      {
        who: string;
        text: string;
        attachments: string[];
        origin: string | null;
        delegated: boolean;
      }
    >
  | Frame<"paused">
  | Frame<"interrupt">
  | Frame<"pick", { value: string | null }>
  | Frame<"language", { value: string | null }>
  | Frame<"menu", { menu: MenuPayload | null }>
  | Frame<"approval", { value: string | null; deadline: string | null }>
  | Frame<"approval_risk", { value: string | null; risk: ApprovalRisk | null }>
  | Frame<"approval_subject", { value: string | null }>
  | Frame<"approval_ask", { value: string | null }>
  | Frame<
      "approval_answered" | "approval_answer",
      { value: string | null; answer: ApprovalAnswer | null }
    >
  | Frame<"compaction_started", { trigger: CompactTrigger | null }>
  | Frame<"compaction_done", { trigger: CompactTrigger | null }>
  | Frame<"compaction_failed", { trigger: CompactTrigger | null; reason: string | null }>
  | Frame<"outbound_files", { files: OutboundFile[]; refused: string[] }>
  | Frame<"gap", { value: (typeof GAP_VALUES)[number] | null }>
  | Frame<"caught_up", { value: (typeof CAUGHT_UP_STATES)[number] | null }>
  | Frame<"error", { value: (typeof CURSOR_ERRORS)[number] | null }>;

export type MalformedReason =
  | "invalid_json"
  | "not_object"
  | "missing_type"
  | "bad_protocol"
  | "bad_session"
  | "bad_seq"
  | "bad_field";

export type DecodedEvent =
  | { kind: "frame"; frame: EventFrame }
  | { kind: "unknown"; t: string; session: string; protocol: number | null; raw: unknown }
  | { kind: "malformed"; reason: Exclude<MalformedReason, "bad_field"> }
  | { kind: "malformed"; reason: "bad_field"; field: string; session: string };

type Fields = Record<string, unknown>;

type Check = (value: unknown) => boolean;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbsent(value: unknown): boolean {
  return value === undefined;
}

const isText: Check = (value) => typeof value === "string";
const isFlag: Check = (value) => typeof value === "boolean";
const isCost: Check = (value) => typeof value === "number";
const isCount: Check = (value) => typeof value === "number" && Number.isInteger(value);
const isNonNegativeCount: Check = (value) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

function shapeOf(fields: Record<string, Check>): Check {
  return (value) =>
    isFields(value) &&
    Object.entries(fields).every(([name, check]) => isAbsent(value[name]) || check(value[name]));
}

function arrayOf(item: Check): Check {
  return (value) => Array.isArray(value) && value.every((entry) => item(entry));
}

function embeddedOf(shape: Check): Check {
  return (value) => {
    if (!isText(value)) {
      return false;
    }
    if (value === "") {
      return true;
    }
    const fields = embeddedFields(value);
    return fields !== null && shape(fields);
  };
}

const toolCallShape = shapeOf({
  id: isText,
  tool: isText,
  detail: isText,
  state: isText,
  error: isText,
  at: isText,
  output_bytes: isCount,
});

const subagentShape = shapeOf({ id: isText, name: isText, kind: isText, state: isText });

const todoShape = shapeOf({ text: isText, state: isText });

const menuShape = shapeOf({
  prompt: isText,
  options: arrayOf(shapeOf({ label: isText, value: isText })),
});

const compactionShape = shapeOf({ trigger: isText, reason: isText });

const outboundShape = shapeOf({
  files: arrayOf(shapeOf({ name: isText, content_type: isText })),
  refused: arrayOf(isText),
});

const injectedShape = shapeOf({
  part: isText,
  tokens: isNonNegativeCount,
  items: isNonNegativeCount,
});

const FIELD_CHECKS: Record<EventType, Record<string, Check>> = {
  chunk: { text: isText },
  thinking: { text: isText },
  status: { text: isText, tool_call: toolCallShape },
  tool_done: { tool_call: toolCallShape },
  todos: { todos: arrayOf(todoShape) },
  subagent: { subagent: subagentShape },
  reset: {},
  reply: {
    text: isText,
    done: isFlag,
    outcome: isText,
    cost: isCost,
    injected: arrayOf(injectedShape),
  },
  abandoned: {},
  closed: { value: isText },
  notice: { value: isText },
  project: { project: isText },
  backend_notice: { value: isText },
  input: { value: isText },
  human: {
    who: isText,
    text: isText,
    attachments: arrayOf(isText),
    origin: isText,
    delegated: isFlag,
  },
  paused: {},
  interrupt: {},
  pick: { value: isText },
  language: { value: isText },
  menu: { value: embeddedOf(menuShape) },
  approval: { value: isText, text: isText },
  approval_risk: { value: isText, text: isText },
  approval_subject: { value: isText },
  approval_ask: { value: isText },
  approval_answered: { value: isText, text: isText },
  approval_answer: { value: isText, text: isText },
  compaction_started: { value: isText },
  compaction_done: { value: embeddedOf(compactionShape) },
  compaction_failed: { value: embeddedOf(compactionShape) },
  outbound_files: { value: embeddedOf(outboundShape) },
  gap: { value: isText },
  caught_up: { value: isText },
  error: { value: isText },
};

function badFieldOf(t: EventType, fields: Fields): string | null {
  for (const [name, check] of Object.entries(FIELD_CHECKS[t])) {
    if (!isAbsent(fields[name]) && !check(fields[name])) {
      return name;
    }
  }
  return null;
}

function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

function choice<Option extends string>(value: unknown, options: readonly Option[]): Option | null {
  return options.find((option) => option === value) ?? null;
}

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function integerOf(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function listOf<Item>(value: unknown, read: (item: unknown) => Item | null): Item[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item: unknown) => {
    const parsed = read(item);
    return parsed === null ? [] : [parsed];
  });
}

function embeddedFields(value: unknown): Fields | null {
  if (typeof value !== "string") {
    return null;
  }
  try {
    const decoded: unknown = JSON.parse(value);
    return isFields(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function toolCallOf(value: unknown): ToolCall | null {
  if (!isFields(value)) {
    return null;
  }
  const id = textOf(value.id);
  const state = choice(value.state, TOOL_STATES);
  if (id === "" || state === null) {
    return null;
  }
  const tool = textOf(value.tool);
  const detail = textOf(value.detail);
  return {
    id,
    tool,
    detail,
    label: [tool, detail].filter((part) => part !== "").join(" "),
    state,
    error: textOf(value.error),
    at: instantOf(value.at),
  };
}

function instantOf(value: unknown): number | null {
  if (typeof value !== "string") {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

function subagentOf(value: unknown): Subagent | null {
  if (!isFields(value)) {
    return null;
  }
  return {
    id: textOf(value.id),
    name: textOf(value.name),
    kind: textOf(value.kind),
    state: textOf(value.state),
  };
}

function todoOf(value: unknown) {
  return isFields(value) ? { text: textOf(value.text), state: textOf(value.state) } : null;
}

function menuOptionOf(value: unknown) {
  return isFields(value) ? { label: textOf(value.label), value: textOf(value.value) } : null;
}

function outboundFileOf(value: unknown) {
  return isFields(value)
    ? { name: textOf(value.name), contentType: textOf(value.content_type) }
    : null;
}

function injectedBlockOf(value: unknown): InjectedBlock | null {
  if (!isFields(value)) {
    return null;
  }
  const part = textOf(value.part);
  const tokens = integerOf(value.tokens);
  if (part === "" || tokens === null) {
    return null;
  }
  return { part, tokens, items: integerOf(value.items) };
}

function menuOf(value: unknown): MenuPayload | null {
  const fields = embeddedFields(value);
  if (fields === null) {
    return null;
  }
  return {
    prompt: textOf(fields.prompt),
    options: listOf(fields.options, menuOptionOf),
  };
}

function stringOf(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function decodeKnown(t: EventType, envelope: Envelope, fields: Fields): EventFrame {
  switch (t) {
    case "chunk":
      return { ...envelope, t, text: textOf(fields.text) };
    case "thinking":
      return { ...envelope, t, text: textOf(fields.text) };
    case "status":
      return { ...envelope, t, text: textOf(fields.text), toolCall: toolCallOf(fields.tool_call) };
    case "tool_done":
      return { ...envelope, t, toolCall: toolCallOf(fields.tool_call) };
    case "todos":
      return { ...envelope, t, todos: listOf(fields.todos, todoOf) };
    case "subagent":
      return { ...envelope, t, subagent: subagentOf(fields.subagent) };
    case "reset":
      return { ...envelope, t };
    case "reply":
      return {
        ...envelope,
        t,
        text: textOf(fields.text),
        done: fields.done === true,
        outcome: choice(fields.outcome, TURN_OUTCOMES),
        cost: typeof fields.cost === "number" && Number.isFinite(fields.cost) ? fields.cost : 0,
        injected: listOf(fields.injected, injectedBlockOf),
      };
    case "abandoned":
      return { ...envelope, t };
    case "closed":
      return { ...envelope, t, value: choice(fields.value, CLOSED_VALUES) };
    case "project":
      return { ...envelope, t, project: nullableText(fields.project) };
    case "notice":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        notice: noticeOfRow(fields.notice),
      };
    case "backend_notice":
    case "input":
    case "pick":
    case "language":
    case "approval_subject":
    case "approval_ask":
      return { ...envelope, t, value: nullableText(fields.value) };
    case "approval":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        deadline: nullableText(fields.text),
      };
    case "approval_risk":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        risk: choice(fields.text, APPROVAL_RISKS),
      };
    case "human":
      return {
        ...envelope,
        t,
        who: textOf(fields.who),
        text: textOf(fields.text),
        attachments: listOf(fields.attachments, stringOf),
        origin: nullableText(fields.origin),
        delegated: fields.delegated === true,
      };
    case "paused":
    case "interrupt":
      return { ...envelope, t };
    case "menu":
      return { ...envelope, t, menu: menuOf(fields.value) };
    case "approval_answered":
    case "approval_answer":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        answer: choice(fields.text, APPROVAL_ANSWERS),
      };
    case "compaction_started":
      return { ...envelope, t, trigger: choice(fields.value, TRIGGERS) };
    case "compaction_done":
      return { ...envelope, t, trigger: choice(embeddedFields(fields.value)?.trigger, TRIGGERS) };
    case "compaction_failed": {
      const failure = embeddedFields(fields.value);
      return {
        ...envelope,
        t,
        trigger: choice(failure?.trigger, TRIGGERS),
        reason: nullableText(failure?.reason),
      };
    }
    case "outbound_files": {
      const outbound = embeddedFields(fields.value);
      return {
        ...envelope,
        t,
        files: listOf(outbound?.files, outboundFileOf),
        refused: listOf(outbound?.refused, stringOf),
      };
    }
    case "gap":
      return { ...envelope, t, value: choice(fields.value, GAP_VALUES) };
    case "caught_up":
      return { ...envelope, t, value: choice(fields.value, CAUGHT_UP_STATES) };
    case "error":
      return { ...envelope, t, value: choice(fields.value, CURSOR_ERRORS) };
  }
}

export function decodeEventFrame(raw: unknown): DecodedEvent {
  if (!isFields(raw)) {
    return { kind: "malformed", reason: "not_object" };
  }
  const t = textOf(raw.t);
  if (t === "") {
    return { kind: "malformed", reason: "missing_type" };
  }
  if (raw.protocol !== undefined && integerOf(raw.protocol) === null) {
    return { kind: "malformed", reason: "bad_protocol" };
  }
  if (raw.session !== undefined && typeof raw.session !== "string") {
    return { kind: "malformed", reason: "bad_session" };
  }
  if (raw.seq !== undefined && integerOf(raw.seq) === null) {
    return { kind: "malformed", reason: "bad_seq" };
  }
  const envelope: Envelope = {
    protocol: integerOf(raw.protocol),
    session: textOf(raw.session),
    seq: integerOf(raw.seq) ?? 0,
    atMs: integerOf(raw.at_ms),
  };
  if (!isEventType(t)) {
    return { kind: "unknown", t, session: envelope.session, protocol: envelope.protocol, raw };
  }
  const field = badFieldOf(t, raw);
  if (field !== null) {
    return { kind: "malformed", reason: "bad_field", field, session: envelope.session };
  }
  return { kind: "frame", frame: decodeKnown(t, envelope, raw) };
}

export function sessionOf(decoded: DecodedEvent): string | null {
  switch (decoded.kind) {
    case "frame":
      return decoded.frame.session;
    case "unknown":
      return decoded.session;
    case "malformed":
      return decoded.reason === "bad_field" ? decoded.session : null;
  }
}

const appFeedTypes = ["notice", "reply", "gap"] as const;

export function isAppFeedLine(line: string): boolean {
  return appFeedTypes.some((type) => line.includes(`"t":"${type}"`));
}

export function decodeEventLine(line: string): DecodedEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return { kind: "malformed", reason: "invalid_json" };
  }
  return decodeEventFrame(parsed);
}

export function protocolOf(decoded: DecodedEvent): number | null {
  switch (decoded.kind) {
    case "frame":
      return decoded.frame.protocol;
    case "unknown":
      return decoded.protocol;
    case "malformed":
      return null;
  }
}

export function newerProtocolOf(decoded: DecodedEvent): number | null {
  const protocol = protocolOf(decoded);
  return protocol !== null && protocol > PROTOCOL_VERSION ? protocol : null;
}
