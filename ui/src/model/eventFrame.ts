import {
  ApprovalAnsweredTextValues,
  CaughtUpValueValues,
  ClosedValueValues,
  CompactTriggerValues,
  ErrorValueValues,
  EventTypeValues,
  GapValueValues,
  QueueOpValues,
  ToolCallStateValues,
  TurnOutcomeValues,
} from "../protocol/constants";
import { badFieldsOf, type ProtocolValidator, shapeErrorsOf } from "../protocol/guard";
import type { MenuOption, MenuPayload, TodoItem } from "../protocol/types";
import {
  validateCompactionDone,
  validateCompactionFailure,
  validateEventFrame,
  validateMenuPayload,
  validateOutboundFrame,
} from "../protocol/validators";
import { type Notice, noticeOfRow } from "./health";
import { type ReplyTable, replyTableOf } from "./replyTable";
import { isRow } from "./wire";

export type EventType = (typeof EventTypeValues)[number];
export type ToolState = (typeof ToolCallStateValues)[number];
export type TurnOutcome = (typeof TurnOutcomeValues)[number];
export type CompactTrigger = (typeof CompactTriggerValues)[number];
export type ApprovalAnswer = (typeof ApprovalAnsweredTextValues)[number];

const APPROVAL_RISKS = ["low", "medium", "high"] as const;

export type ApprovalRisk = (typeof APPROVAL_RISKS)[number];

export interface QuotedReply {
  who: string;
  text: string;
}

export interface ProviderOutage {
  provider: string;
  code: number;
  at: number;
  attempt: number;
  lostMs: number | null;
}

export interface ToolMeasures {
  added?: number;
  removed?: number;
  paths?: string[];
  results?: number;
  files?: number;
  lines?: number;
  summary?: string;
}

export interface ToolCall extends ToolMeasures {
  id: string;
  tool: string;
  detail: string;
  label: string;
  state: ToolState;
  error: string;
  at: number | null;
}

export interface Subagent {
  id: string;
  name: string;
  kind: string;
  state: string;
}

export type { MenuOption, MenuPayload, TodoItem };

export interface OutboundFile {
  name: string;
  contentType: string;
}

export interface InjectedBlock {
  part: string;
  tokens: number;
  items: number | null;
}

const testVerdicts = ["passed", "failed"] as const;

export interface TurnSummary {
  files: number | null;
  tests: (typeof testVerdicts)[number] | null;
  durationMs: number | null;
  readyToPush: boolean;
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
  | Frame<"chunk", { text: string; table: ReplyTable | null; quote: QuotedReply | null }>
  | Frame<"thinking", { text: string }>
  | Frame<"status", { text: string; toolCall: ToolCall | null; outage: ProviderOutage | null }>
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
        summary: TurnSummary | null;
      }
    >
  | Frame<"abandoned">
  | Frame<"closed", { value: (typeof ClosedValueValues)[number] | null }>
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
        from: string | null;
        authorId: string | null;
      }
    >
  | Frame<"paused">
  | Frame<"interrupt">
  | Frame<"pick", { value: string | null }>
  | Frame<"language", { value: string | null }>
  | Frame<"menu", { menu: MenuPayload | null }>
  | Frame<"approval", { value: string | null; deadline: string | null }>
  | Frame<"approval_risk", { value: string | null; risk: ApprovalRisk | null }>
  | Frame<"approval_subject", { value: string | null; text: string }>
  | Frame<
      "approval_answered",
      {
        value: string | null;
        answer: ApprovalAnswer | null;
        who: string | null;
        origin: string | null;
      }
    >
  | Frame<"compaction_started", { trigger: CompactTrigger | null }>
  | Frame<"compaction_done", { trigger: CompactTrigger | null }>
  | Frame<"compaction_failed", { trigger: CompactTrigger | null; reason: string | null }>
  | Frame<"outbound_files", { files: OutboundFile[]; refused: string[] }>
  | Frame<"gap", { value: (typeof GapValueValues)[number] | null }>
  | Frame<"caught_up", { value: (typeof CaughtUpValueValues)[number] | null }>
  | Frame<"queue", { value: string | null; op: (typeof QueueOpValues)[number] | null }>
  | Frame<"error", { value: (typeof ErrorValueValues)[number] | null }>;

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

const ENVELOPE_REASONS: Readonly<Record<string, Exclude<MalformedReason, "bad_field">>> = {
  protocol: "bad_protocol",
  session: "bad_session",
  seq: "bad_seq",
};

const EMBEDDED_VALIDATORS: Readonly<Partial<Record<EventType, ProtocolValidator<unknown>>>> = {
  menu: validateMenuPayload,
  compaction_done: validateCompactionDone,
  compaction_failed: validateCompactionFailure,
  outbound_files: validateOutboundFrame,
};

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEventType(value: string): value is EventType {
  return (EventTypeValues as readonly string[]).includes(value);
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

function stringOf(value: unknown): string | null {
  return typeof value === "string" ? value : null;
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

function instantOf(value: unknown): number | null {
  if (typeof value !== "string") {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

const countedMeasures = ["added", "removed", "results", "files", "lines"] as const;

function measuresOf(fields: Fields): ToolMeasures {
  const measures: ToolMeasures = {};
  for (const name of countedMeasures) {
    const count = integerOf(fields[name]);
    if (count !== null) {
      measures[name] = count;
    }
  }
  const paths = listOf(fields.paths, nullableText);
  const summary = nullableText(fields.summary);
  return {
    ...measures,
    ...(paths.length === 0 ? {} : { paths }),
    ...(summary === null ? {} : { summary }),
  };
}

function toolCallOf(value: unknown): ToolCall | null {
  if (!isFields(value)) {
    return null;
  }
  const id = textOf(value.id);
  const state = choice(value.state, ToolCallStateValues);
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
    ...measuresOf(value),
  };
}

function quotedReplyOf(value: unknown): QuotedReply | null {
  if (!isFields(value)) {
    return null;
  }
  const who = textOf(value.who);
  const text = textOf(value.text);
  return who === "" || text === "" ? null : { who, text };
}

function outageOf(value: unknown): ProviderOutage | null {
  if (!isFields(value)) {
    return null;
  }
  const provider = textOf(value.provider);
  const code = integerOf(value.code);
  const at = instantOf(value.at);
  const attempt = integerOf(value.attempt);
  if (provider === "" || code === null || at === null || attempt === null) {
    return null;
  }
  return { provider, code, at, attempt, lostMs: integerOf(value.lost_ms) };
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

function todoOf(value: unknown): TodoItem | null {
  return isFields(value) ? { text: textOf(value.text), state: textOf(value.state) } : null;
}

function menuOptionOf(value: unknown): MenuOption | null {
  return isFields(value) ? { label: textOf(value.label), value: textOf(value.value) } : null;
}

function outboundFileOf(value: unknown): OutboundFile | null {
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

export function turnSummaryOf(value: unknown): TurnSummary | null {
  if (!isRow(value)) {
    return null;
  }
  return {
    files: integerOf(value.files),
    tests: choice(value.tests, testVerdicts),
    durationMs: integerOf(value.duration_ms),
    readyToPush: value.ready_to_push === true,
  };
}

function decodeKnown(t: EventType, envelope: Envelope, fields: Fields): EventFrame {
  switch (t) {
    case "chunk":
      return {
        ...envelope,
        t,
        text: textOf(fields.text),
        table: replyTableOf(fields.block),
        quote: quotedReplyOf(fields.quote),
      };
    case "thinking":
      return { ...envelope, t, text: textOf(fields.text) };
    case "status":
      return {
        ...envelope,
        t,
        text: textOf(fields.text),
        toolCall: toolCallOf(fields.tool_call),
        outage: outageOf(fields.outage),
      };
    case "tool_done":
      return { ...envelope, t, toolCall: toolCallOf(fields.tool_call) };
    case "todos":
      return { ...envelope, t, todos: listOf(fields.todos, todoOf) };
    case "subagent":
      return { ...envelope, t, subagent: subagentOf(fields.subagent) };
    case "reset":
    case "abandoned":
    case "paused":
    case "interrupt":
      return { ...envelope, t };
    case "reply":
      return {
        ...envelope,
        t,
        text: textOf(fields.text),
        done: fields.done === true,
        outcome: choice(fields.outcome, TurnOutcomeValues),
        cost: typeof fields.cost === "number" && Number.isFinite(fields.cost) ? fields.cost : 0,
        injected: listOf(fields.injected, injectedBlockOf),
        summary: turnSummaryOf(fields.summary),
      };
    case "closed":
      return { ...envelope, t, value: choice(fields.value, ClosedValueValues) };
    case "notice":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        notice: noticeOfRow(fields.notice),
      };
    case "project":
      return { ...envelope, t, project: nullableText(fields.project) };
    case "backend_notice":
    case "input":
    case "pick":
    case "language":
      return { ...envelope, t, value: nullableText(fields.value) };
    case "approval_subject":
      return { ...envelope, t, value: nullableText(fields.value), text: textOf(fields.text) };
    case "human":
      return {
        ...envelope,
        t,
        who: textOf(fields.who),
        text: textOf(fields.text),
        attachments: listOf(fields.attachments, stringOf),
        origin: nullableText(fields.origin),
        delegated: fields.delegated === true,
        from: nullableText(fields.from),
        authorId: nullableText(fields.author_id),
      };
    case "menu":
      return { ...envelope, t, menu: menuOf(fields.value) };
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
    case "approval_answered":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        answer: choice(fields.text, ApprovalAnsweredTextValues),
        who: nullableText(fields.who),
        origin: nullableText(fields.origin),
      };
    case "compaction_started":
      return { ...envelope, t, trigger: choice(fields.value, CompactTriggerValues) };
    case "compaction_done":
      return {
        ...envelope,
        t,
        trigger: choice(embeddedFields(fields.value)?.trigger, CompactTriggerValues),
      };
    case "compaction_failed": {
      const failure = embeddedFields(fields.value);
      return {
        ...envelope,
        t,
        trigger: choice(failure?.trigger, CompactTriggerValues),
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
      return { ...envelope, t, value: choice(fields.value, GapValueValues) };
    case "caught_up":
      return { ...envelope, t, value: choice(fields.value, CaughtUpValueValues) };
    case "queue":
      return {
        ...envelope,
        t,
        value: nullableText(fields.value),
        op: choice(isFields(fields.queue) ? fields.queue.op : null, QueueOpValues),
      };
    case "error":
      return { ...envelope, t, value: choice(fields.value, ErrorValueValues) };
  }
}

function isMalformedEmbedded(t: EventType, fields: Fields): boolean {
  const validate = EMBEDDED_VALIDATORS[t];
  const value = fields.value;
  if (validate === undefined || typeof value !== "string" || value === "") {
    return false;
  }
  let payload: unknown;
  try {
    payload = JSON.parse(value);
  } catch {
    return true;
  }
  validate(payload);
  return shapeErrorsOf(validate).length > 0;
}

export function decodeEventFrame(raw: unknown): DecodedEvent {
  if (!isFields(raw)) {
    return { kind: "malformed", reason: "not_object" };
  }
  if (textOf(raw.t) === "") {
    return { kind: "malformed", reason: "missing_type" };
  }
  validateEventFrame(raw);
  const badFields = badFieldsOf(validateEventFrame);
  for (const [field, reason] of Object.entries(ENVELOPE_REASONS)) {
    if (badFields.includes(field)) {
      return { kind: "malformed", reason };
    }
  }
  const t = textOf(raw.t);
  const session = textOf(raw.session);
  const protocol = integerOf(raw.protocol);
  if (!isEventType(t)) {
    return { kind: "unknown", t, session, protocol, raw };
  }
  const field = badFields[0];
  if (field !== undefined) {
    return { kind: "malformed", reason: "bad_field", field, session };
  }
  if (isMalformedEmbedded(t, raw)) {
    return { kind: "malformed", reason: "bad_field", field: "value", session };
  }
  const envelope: Envelope = {
    protocol,
    session,
    seq: integerOf(raw.seq) ?? 0,
    atMs: integerOf(raw.at_ms),
  };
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
