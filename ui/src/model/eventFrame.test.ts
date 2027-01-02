import { describe, expect, it } from "vitest";
import { EventTypeValues } from "../protocol/constants";
import { decodeEventFrame, decodeEventLine, type EventType, isAppFeedLine } from "./eventFrame";

const envelope = { protocol: 2, session: "fix-auth", seq: 1 };

const examples: Record<EventType, Record<string, unknown>> = {
  chunk: { ...envelope, t: "chunk", text: "Bonjour" },
  queue: { ...envelope, t: "queue", value: "Relire le plan", queue: { op: "added" } },
  thinking: { ...envelope, t: "thinking", text: "Je lis le fichier" },
  status: {
    ...envelope,
    t: "status",
    text: "Read a.go",
    tool_call: { id: "c1", tool: "Read", detail: "a.go", state: "started", output_bytes: 0 },
  },
  tool_done: {
    ...envelope,
    t: "tool_done",
    tool_call: {
      id: "c1",
      tool: "Read",
      detail: "a.go",
      state: "failed",
      error: "exit 1",
      at: "2026-12-07T10:00:00Z",
      output_bytes: 12,
    },
  },
  todos: {
    ...envelope,
    t: "todos",
    todos: [
      { text: "Écrire le décodeur", state: "done" },
      { text: "Brancher l'interface", state: "open" },
    ],
  },
  subagent: {
    ...envelope,
    t: "subagent",
    subagent: { id: "s1", name: "revue", kind: "review", state: "running" },
  },
  reset: { ...envelope, t: "reset" },
  reply: {
    ...envelope,
    t: "reply",
    text: "Fait.",
    done: true,
    outcome: "interrupted",
    cost: 0.02,
    tokens: 1200,
    tokens_in: 900,
    cache_read: 0,
    cache_create: 0,
    models: [{ model: "claude", in: 900, out: 300, cache_read: 0, cache_create: 0, cost: 0.02 }],
  },
  abandoned: { ...envelope, t: "abandoned" },
  closed: { ...envelope, t: "closed", value: "renamed" },
  notice: { ...envelope, t: "notice", value: "3" },
  project: { ...envelope, t: "project", project: "boutique" },
  backend_notice: { ...envelope, t: "backend_notice", value: "42" },
  input: { ...envelope, t: "input", value: "queued" },
  human: { ...envelope, t: "human", who: "alice", text: "corrige", attachments: ["a.png"] },
  paused: { ...envelope, t: "paused" },
  interrupt: { ...envelope, t: "interrupt" },
  pick: { ...envelope, t: "pick", value: "1" },
  language: { ...envelope, t: "language", value: "fr" },
  menu: {
    ...envelope,
    t: "menu",
    value: JSON.stringify({ prompt: "Choisir", options: [{ label: "Oui", value: "yes" }] }),
  },
  approval: { ...envelope, t: "approval", value: "a1" },
  approval_risk: { ...envelope, t: "approval_risk", value: "high" },
  approval_subject: { ...envelope, t: "approval_subject", value: "rm -rf build" },
  approval_answered: { ...envelope, t: "approval_answered", value: "a1", text: "allow" },
  compaction_started: { ...envelope, t: "compaction_started", value: "manual" },
  compaction_done: {
    ...envelope,
    t: "compaction_done",
    value: JSON.stringify({ trigger: "automatic", notice: { code: 12, args: [] } }),
  },
  compaction_failed: {
    ...envelope,
    t: "compaction_failed",
    value: JSON.stringify({ trigger: "manual", reason: "history_timeout" }),
  },
  outbound_files: {
    ...envelope,
    t: "outbound_files",
    value: JSON.stringify({
      files: [{ name: "a.txt", content_type: "text/plain" }],
      refused: ["x.exe"],
    }),
  },
  gap: { ...envelope, t: "gap", value: "dropped" },
  caught_up: { ...envelope, t: "caught_up", value: "running" },
  error: { ...envelope, t: "error", value: "malformed_cursor" },
};

function decodedFrameOf(raw: unknown) {
  const decoded = decodeEventFrame(raw);
  if (decoded.kind !== "frame") {
    throw new Error(`not a frame: ${decoded.kind}`);
  }
  return decoded.frame;
}

describe("typed payloads", () => {
  it("reads the tool call of a status frame with its label", () => {
    expect(decodedFrameOf(examples.status)).toMatchObject({
      t: "status",
      text: "Read a.go",
      toolCall: { id: "c1", state: "started", label: "Read a.go" },
    });
  });

  const outage = {
    provider: "Anthropic",
    code: 529,
    at: "2026-12-07T10:00:00Z",
    attempt: 2,
    lost_ms: 8000,
  };

  it("reads a provider outage the turn recovered from", () => {
    expect(decodedFrameOf({ ...examples.status, outage })).toMatchObject({
      outage: {
        provider: "Anthropic",
        code: 529,
        at: Date.parse("2026-12-07T10:00:00Z"),
        attempt: 2,
        lostMs: 8000,
      },
    });
  });

  it("keeps an outage whose lost time is unknown", () => {
    expect(
      decodedFrameOf({ ...examples.status, outage: { ...outage, lost_ms: undefined } }),
    ).toMatchObject({ outage: { code: 529, lostMs: null } });
  });

  it.each(["provider", "code", "at", "attempt"])(
    "reads no outage when its %s is missing, rather than inventing it",
    (field) => {
      expect(
        decodedFrameOf({ ...examples.status, outage: { ...outage, [field]: undefined } }),
      ).toMatchObject({ t: "status", outage: null });
    },
  );

  it("reads the error of a failed tool", () => {
    expect(decodedFrameOf(examples.tool_done)).toMatchObject({
      toolCall: { state: "failed", error: "exit 1" },
    });
  });

  it("reads the reply outcome, cost and text", () => {
    expect(decodedFrameOf(examples.reply)).toMatchObject({
      t: "reply",
      text: "Fait.",
      done: true,
      outcome: "interrupted",
      cost: 0.02,
    });
  });

  it("reads the injected blocks of a reply, an absent item count staying unknown", () => {
    expect(
      decodedFrameOf({
        ...envelope,
        t: "reply",
        done: true,
        injected: [
          { part: "memory", tokens: 420, items: 12 },
          { part: "identity", tokens: 30 },
          { part: "memory", tokens: 0, items: 0 },
        ],
      }),
    ).toMatchObject({
      injected: [
        { part: "memory", tokens: 420, items: 12 },
        { part: "identity", tokens: 30, items: null },
        { part: "memory", tokens: 0, items: 0 },
      ],
    });
  });

  it("reads no injected block from a reply that sends none", () => {
    expect(decodedFrameOf({ ...envelope, t: "reply", done: true })).toMatchObject({
      injected: [],
    });
  });

  it("refuses an injected block whose item count is text", () => {
    expect(
      decodeEventFrame({
        ...envelope,
        t: "reply",
        done: true,
        injected: [{ part: "memory", tokens: 1, items: "12" }],
      }),
    ).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field: "injected",
      session: envelope.session,
    });
  });

  it("refuses an injected block whose item count is negative", () => {
    expect(
      decodeEventFrame({
        ...envelope,
        t: "reply",
        done: true,
        injected: [{ part: "memory", tokens: 1, items: -3 }],
      }),
    ).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field: "injected",
      session: envelope.session,
    });
  });

  it("refuses an injected block whose token count is negative", () => {
    expect(
      decodeEventFrame({
        ...envelope,
        t: "reply",
        done: true,
        injected: [{ part: "memory", tokens: -1, items: 2 }],
      }),
    ).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field: "injected",
      session: envelope.session,
    });
  });

  it("reads the todos and the subagent", () => {
    expect(decodedFrameOf(examples.todos)).toMatchObject({
      todos: [
        { text: "Écrire le décodeur", state: "done" },
        { text: "Brancher l'interface", state: "open" },
      ],
    });
    expect(decodedFrameOf(examples.subagent)).toMatchObject({
      subagent: { id: "s1", name: "revue", kind: "review", state: "running" },
    });
  });

  it("reads the project a session moved to", () => {
    expect(decodedFrameOf(examples.project)).toMatchObject({ project: "boutique" });
  });

  it("reads the code and text arguments of a notice", () => {
    expect(
      decodedFrameOf({
        ...envelope,
        t: "notice",
        notice: {
          code: 62,
          args: [
            { name: "Name", kind: 1, value: "fix-auth" },
            { name: "Number", kind: 1, value: "12" },
          ],
        },
      }),
    ).toMatchObject({
      notice: {
        code: 62,
        args: [
          { name: "Name", value: "fix-auth" },
          { name: "Number", value: "12" },
        ],
      },
    });
  });

  it("reads the attachments of a human frame", () => {
    expect(decodedFrameOf(examples.human)).toMatchObject({ who: "alice", attachments: ["a.png"] });
  });

  it("reads the menu options from its embedded JSON", () => {
    expect(decodedFrameOf(examples.menu)).toMatchObject({
      menu: { prompt: "Choisir", options: [{ label: "Oui", value: "yes" }] },
    });
  });

  it("keeps the deadline an approval announces in its text", () => {
    expect(
      decodedFrameOf({ ...envelope, t: "approval", value: "a1", text: "2026-12-07T10:05:00Z" }),
    ).toMatchObject({ value: "a1", deadline: "2026-12-07T10:05:00Z" });
  });

  it("reads the risk an approval announces, and nothing it does not know", () => {
    expect(
      decodedFrameOf({ ...envelope, t: "approval_risk", value: "a1", text: "high" }),
    ).toMatchObject({
      value: "a1",
      risk: "high",
    });
    expect(
      decodedFrameOf({ ...envelope, t: "approval_risk", value: "a1", text: "extreme" }),
    ).toMatchObject({
      risk: null,
    });
  });

  it("reads the decision of an answered approval", () => {
    expect(decodedFrameOf(examples.approval_answered)).toMatchObject({
      value: "a1",
      answer: "allow",
    });
  });

  it.each(["approval_ask", "approval_answer"])(
    "treats %s, which never reaches the events socket, as an unknown type",
    (t) => {
      expect(decodeEventFrame({ ...envelope, t, value: "a1", text: "deny" })).toMatchObject({
        kind: "unknown",
        t,
      });
    },
  );

  it("reads the instant and the origin of a human frame", () => {
    const raw = {
      ...envelope,
      t: "human",
      who: "alice",
      text: "salut",
      attachments: [],
      origin: "discord",
      at_ms: 1786888920000,
    };
    expect(decodeEventFrame(raw)).toMatchObject({
      kind: "frame",
      frame: { atMs: 1786888920000, origin: "discord" },
    });
  });

  it("reads a human frame delegated to a sub-agent as delegated", () => {
    expect(
      decodedFrameOf({ ...envelope, t: "human", who: "Claude", text: "fais", delegated: true }),
    ).toMatchObject({ delegated: true });
  });

  it("reads a human frame without the delegated flag as not delegated", () => {
    expect(
      decodedFrameOf({ ...envelope, t: "human", who: "Claude", text: "salut", attachments: [] }),
    ).toMatchObject({ delegated: false });
  });

  it("reads the session and the person behind a human frame", () => {
    const frame = { ...envelope, t: "human", who: "handoff", text: "fini", attachments: [] };
    expect(decodedFrameOf({ ...frame, from: "tui" })).toMatchObject({
      from: "tui",
      authorId: null,
    });
    expect(decodedFrameOf({ ...frame, author_id: "42" })).toMatchObject({
      from: null,
      authorId: "42",
    });
  });

  it("reads the trigger and the reason of a compaction", () => {
    expect(decodedFrameOf(examples.compaction_started)).toMatchObject({ trigger: "manual" });
    expect(decodedFrameOf(examples.compaction_done)).toMatchObject({ trigger: "automatic" });
    expect(decodedFrameOf(examples.compaction_failed)).toMatchObject({
      trigger: "manual",
      reason: "history_timeout",
    });
  });

  it("reads the files and the refused names of an outbound frame", () => {
    expect(decodedFrameOf(examples.outbound_files)).toMatchObject({
      files: [{ name: "a.txt", contentType: "text/plain" }],
      refused: ["x.exe"],
    });
  });

  it("gives null for an enum value the schema does not list", () => {
    expect(decodedFrameOf({ ...envelope, t: "gap", value: "later" })).toMatchObject({
      value: null,
    });
    expect(decodedFrameOf({ ...envelope, t: "compaction_started", value: "odd" })).toMatchObject({
      trigger: null,
    });
    expect(decodedFrameOf({ ...envelope, t: "reply", done: true, outcome: "odd" })).toMatchObject({
      outcome: null,
    });
  });

  it("reads the quote of a chunk only when it is whole", () => {
    const quoteOf = (quote: unknown) => {
      const frame = decodedFrameOf({ ...envelope, t: "chunk", text: "ok", quote });
      return frame?.t === "chunk" ? frame.quote : undefined;
    };
    expect(quoteOf({ who: "Shan", text: "regarde le web" })).toEqual({
      who: "Shan",
      text: "regarde le web",
    });
    for (const broken of ["Shan", { who: "", text: "x" }, { who: "Shan" }]) {
      expect(quoteOf(broken)).toBeNull();
    }
  });

  it("reads the fields of an older daemon as absent", () => {
    expect(decodedFrameOf({ t: "chunk" })).toMatchObject({
      protocol: null,
      session: "",
      seq: 0,
      text: "",
      table: null,
      quote: null,
    });
  });

  it.each(EventTypeValues)("never throws on a %s frame with wrong field types", (t) => {
    const hostile = {
      t,
      protocol: 2,
      session: "s",
      seq: 1,
      value: 1,
      text: null,
      who: 3,
      todos: 5,
      tool_call: "x",
      subagent: [],
      menu: 4,
      attachments: "x",
      models: null,
    };
    expect(() => decodeEventFrame(hostile)).not.toThrow();
    expect(["frame", "malformed"]).toContain(decodeEventFrame(hostile).kind);
  });

  it.each(EventTypeValues)("never throws on a %s frame with only its type", (t) => {
    expect(decodeEventFrame({ t })).toMatchObject({ kind: "frame", frame: { t, session: "" } });
  });
});

describe("field types", () => {
  it.each([
    ["a reply whose done is text", { t: "reply", done: "yes" }, "done"],
    ["a reply whose text is a number", { t: "reply", text: 5 }, "text"],
    ["a reply whose cost is text", { t: "reply", cost: "x" }, "cost"],
    [
      "a human frame with a number among its attachments",
      { t: "human", attachments: ["ok", 3] },
      "attachments",
    ],
    ["a status whose tool call is text", { t: "status", tool_call: "x" }, "tool_call"],
    [
      "a tool call whose byte count is text",
      { t: "tool_done", tool_call: { id: "c1", state: "failed", output_bytes: "3" } },
      "tool_call",
    ],
    ["a todo whose state is a number", { t: "todos", todos: [{ text: "a", state: 3 }] }, "todos"],
    ["a value that is a number on a text frame", { t: "approval", value: 1 }, "value"],
    [
      "a human frame whose delegated flag is the text true",
      { t: "human", delegated: "true" },
      "delegated",
    ],
    [
      "a human frame whose delegated flag is the number 1",
      { t: "human", delegated: 1 },
      "delegated",
    ],
    ["a menu whose embedded JSON does not parse", { t: "menu", value: "{oops" }, "value"],
    [
      "an outbound frame whose files are text",
      { t: "outbound_files", value: JSON.stringify({ files: ["a.txt"] }) },
      "value",
    ],
  ])("refuses %s and names the field", (_label, fields, field) => {
    expect(decodeEventFrame({ ...envelope, ...fields })).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field,
      session: envelope.session,
    });
  });

  it("tolerates an absent field", () => {
    expect(decodedFrameOf({ ...envelope, t: "reply" })).toMatchObject({
      done: false,
      text: "",
      cost: 0,
    });
  });

  it("refuses a null field and names it", () => {
    expect(decodeEventFrame({ ...envelope, t: "reply", done: null })).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field: "done",
      session: envelope.session,
    });
    expect(
      decodeEventFrame({ ...envelope, t: "status", tool_call: { id: "c1", tool: null } }),
    ).toEqual({
      kind: "malformed",
      reason: "bad_field",
      field: "tool_call",
      session: envelope.session,
    });
  });
});

describe("tool calls", () => {
  it("drops a tool call without id or with an unknown state", () => {
    expect(
      decodedFrameOf({
        ...envelope,
        t: "status",
        text: "Read",
        tool_call: { tool: "Read", state: "started" },
      }),
    ).toMatchObject({ toolCall: null });
    expect(
      decodedFrameOf({ ...envelope, t: "tool_done", tool_call: { id: "c1", state: "paused" } }),
    ).toMatchObject({ toolCall: null });
  });
});

describe("malformed lines", () => {
  it.each([
    ["not json", "invalid_json"],
    ["[]", "not_object"],
    ["null", "not_object"],
    ["{}", "missing_type"],
    ['{"t":""}', "missing_type"],
    ['{"t":4}', "missing_type"],
    ['{"t":"chunk","protocol":"2"}', "bad_protocol"],
    ['{"t":"chunk","protocol":2.5}', "bad_protocol"],
    ['{"t":"chunk","session":7}', "bad_session"],
    ['{"t":"chunk","seq":"1"}', "bad_seq"],
  ])("refuses %s as %s", (line, reason) => {
    expect(decodeEventLine(line)).toEqual({ kind: "malformed", reason });
  });
});

describe("unknown types", () => {
  it("surfaces a type the app does not know, with its raw frame", () => {
    const raw = { t: "future_event", protocol: 2, session: "fix-auth", seq: 9, extra: true };
    expect(decodeEventFrame(raw)).toEqual({
      kind: "unknown",
      t: "future_event",
      session: "fix-auth",
      protocol: 2,
      raw,
    });
  });
});

describe("tool call instants", () => {
  it("reads the daemon instant of a tool call as epoch milliseconds", () => {
    const frame = decodedFrameOf({
      ...envelope,
      t: "status",
      tool_call: { id: "c1", tool: "Read", state: "started", at: "2026-12-07T10:00:00Z" },
    });
    expect(frame).toMatchObject({ toolCall: { at: Date.parse("2026-12-07T10:00:00Z") } });
  });

  it("leaves the instant empty when the daemon sends none", () => {
    const frame = decodedFrameOf({
      ...envelope,
      t: "status",
      tool_call: { id: "c1", tool: "Read", state: "started" },
    });
    expect(frame).toMatchObject({ toolCall: { at: null } });
  });

  it("leaves the instant empty when the daemon sends an unreadable one", () => {
    const frame = decodedFrameOf({
      ...envelope,
      t: "status",
      tool_call: { id: "c1", tool: "Read", state: "started", at: "bientôt" },
    });
    expect(frame).toMatchObject({ toolCall: { at: null } });
  });
});

describe("app feed prefilter", () => {
  it.each([
    ['{"t":"notice","session":"a"}', true],
    ['{"t":"reply","session":"a"}', true],
    ['{"t":"gap","value":"dropped"}', true],
    ['{"t":"human","session":"a"}', false],
    ['{"t":"tool","session":"a"}', false],
    ['{"t":"approval","session":"a"}', false],
  ])("keeps %s only when its type reaches the app feed: %s", (line, keep) => {
    expect(isAppFeedLine(line)).toBe(keep);
  });
});

describe("the result of a tool", () => {
  function toolOf(counts: object) {
    const frame = decodedFrameOf({
      ...envelope,
      t: "tool_done",
      tool_call: { id: "c1", tool: "Write", state: "succeeded", ...counts },
    });
    return frame.t === "tool_done" ? frame.toolCall : null;
  }

  it("is read from the frame", () => {
    const result = {
      added: 96,
      removed: 4,
      results: 38,
      paths: ["a.go", "b.go"],
      summary: "tests verts",
    };
    expect(toolOf(result)).toMatchObject(result);
  });

  it("stays absent when the daemon does not give it", () => {
    for (const call of [
      toolOf({}),
      toolOf({ added: "96", results: "38", paths: [], summary: "" }),
    ]) {
      for (const field of ["added", "removed", "results", "paths", "summary"]) {
        expect(call).not.toHaveProperty(field);
      }
    }
  });

  it("reads where a tool looked and how much it brought back", () => {
    const measures = { paths: ["desktop/", "gateways/"], results: 38, files: 10, lines: 412 };
    expect(toolOf(measures)).toMatchObject(measures);
    expect(toolOf({ paths: [], results: null })).not.toHaveProperty("paths");
    expect(toolOf({ paths: [], results: null })).not.toHaveProperty("results");
  });
});
