import { describe, expect, it } from "vitest";
import { decodeEventLine, type EventFrame } from "./eventFrame";
import { emptyTranscript, foldEvent, isTurnRunning, type Transcript } from "./events";

function frameOf(line: object): EventFrame {
  const decoded = decodeEventLine(JSON.stringify(line));
  if (decoded.kind !== "frame") {
    throw new Error(`not a frame: ${decoded.kind}`);
  }
  return decoded.frame;
}

function fold(lines: object[]): Transcript {
  const transcript = emptyTranscript();
  for (const line of lines) {
    foldEvent(transcript, frameOf(line));
  }
  return transcript;
}

function foldAt(transcript: Transcript, line: object, observedAt: number) {
  foldEvent(transcript, frameOf(line), observedAt);
}

describe("foldEvent", () => {
  it("builds a turn from the prompt, the tools and the streamed answer", () => {
    const transcript = fold([
      { t: "human", who: "alice", text: "fix it", seq: 1 },
      {
        t: "status",
        text: "Read a.go",
        tool_call: { id: "c1", tool: "Read", detail: "a.go", state: "started" },
        seq: 2,
      },
      {
        t: "tool_done",
        tool_call: { id: "c1", tool: "Read", detail: "a.go", state: "succeeded" },
        seq: 3,
      },
      { t: "chunk", text: "Done ", seq: 4 },
      { t: "chunk", text: "now.", seq: 5 },
    ]);
    expect(transcript.entries.map((entry) => entry.kind)).toEqual(["user", "tool", "assistant"]);
    expect(transcript.entries[1]).toMatchObject({ label: "Read a.go", state: "succeeded" });
    expect(transcript.entries[2]).toMatchObject({ text: "Done now.", done: false });
    expect(isTurnRunning(transcript)).toBe(true);
  });

  it("keeps the lines a tool changed, whether or not its start was seen", () => {
    const done = {
      t: "tool_done",
      tool_call: { id: "c1", tool: "Write", detail: "a.go", state: "succeeded", added: 96 },
      seq: 3,
    };
    const started = {
      t: "status",
      text: "Write a.go",
      tool_call: { id: "c1", tool: "Write", detail: "a.go", state: "started" },
      seq: 2,
    };
    expect(fold([started, done]).entries).toMatchObject([{ kind: "tool", added: 96 }]);
    expect(fold([done]).entries).toMatchObject([{ kind: "tool", added: 96 }]);
  });

  it("keeps a table where the answer had got to, through the final reply", () => {
    const block = { type: "hx.table", title: "", columns: ["a"], rows: [["1"]] };
    const opening = [
      { t: "human", text: "hi", seq: 1 },
      { t: "chunk", text: "Avant.", block, seq: 2 },
      { t: "chunk", text: " Après.", block, seq: 3 },
    ];
    const placed = [{ offset: 6 }, { offset: 13 }];
    expect(fold(opening).entries[1]).toMatchObject({ tables: placed });
    expect(
      fold([...opening, { t: "reply", text: "Avant. Après.", done: true, seq: 4 }]).entries[1],
    ).toMatchObject({ done: true, tables: placed });
  });

  it("keeps the first quote an answer carries, through the final reply", () => {
    const quote = { who: "Alice", text: "regarde le web" };
    const opening = [
      { t: "human", text: "hi", seq: 1 },
      { t: "chunk", text: "Bonne ", seq: 2 },
      { t: "chunk", text: "idée", quote, seq: 3 },
      { t: "chunk", text: ".", quote: { who: "Autre", text: "non" }, seq: 4 },
    ];
    expect(fold(opening).entries[1]).toMatchObject({ quote });
    expect(
      fold([...opening, { t: "reply", text: "Bonne idée.", done: true, seq: 5 }]).entries[1],
    ).toMatchObject({ done: true, quote });
  });

  it("replaces the streamed text with the final reply", () => {
    const transcript = fold([
      { t: "human", text: "hi", seq: 1 },
      { t: "chunk", text: "draft", seq: 2 },
      { t: "reply", text: "final", done: true, cost: 0.01, seq: 3 },
    ]);
    expect(transcript.entries).toHaveLength(2);
    expect(transcript.entries[1]).toMatchObject({
      text: "final",
      done: true,
      cost: 0.01,
      outcome: "completed",
    });
    expect(transcript.activity).toBe("");
    expect(isTurnRunning(transcript)).toBe(false);
  });

  it("keeps the streamed text when the reply carries none", () => {
    const transcript = fold([
      { t: "chunk", text: "partial", seq: 1 },
      { t: "reply", done: true, outcome: "interrupted", seq: 2 },
    ]);
    expect(transcript.entries[0]).toMatchObject({ text: "partial", outcome: "interrupted" });
  });

  it("forgets the streamed text when the backend restarts the turn", () => {
    const transcript = fold([
      { t: "human", text: "go", seq: 1 },
      { t: "chunk", text: "lost", seq: 2 },
      { t: "reset", seq: 3 },
      { t: "chunk", text: "kept", seq: 4 },
    ]);
    expect(transcript.entries.at(-1)).toMatchObject({ text: "kept" });
    expect(transcript.entries).toHaveLength(2);
  });

  it("ignores an event replayed twice", () => {
    const transcript = fold([
      { t: "human", text: "once", seq: 1 },
      { t: "human", text: "once", seq: 1 },
    ]);
    expect(transcript.entries).toHaveLength(1);
  });

  it("shows the failure of a tool", () => {
    const transcript = fold([
      { t: "status", text: "Bash", tool_call: { id: "b", tool: "Bash", state: "started" }, seq: 1 },
      {
        t: "tool_done",
        tool_call: { id: "b", tool: "Bash", state: "failed", error: "exit 1" },
        seq: 2,
      },
    ]);
    expect(transcript.entries[0]).toMatchObject({ state: "failed", error: "exit 1" });
  });

  it("dates a step from the moment it was observed starting", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
      5000,
    );
    expect(transcript.entries[0]).toMatchObject({ since: 5000 });
  });

  it("keeps the start of a step when it ends", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
      5000,
    );
    foldAt(
      transcript,
      { t: "tool_done", tool_call: { id: "g", tool: "Bash", state: "succeeded" }, seq: 2 },
      9000,
    );
    expect(transcript.entries[0]).toMatchObject({ state: "succeeded", since: 5000 });
  });

  it("leaves a step undated when no time was observed", () => {
    const transcript = fold([
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
    ]);
    expect(transcript.entries[0]).toMatchObject({ since: null });
  });

  it("keeps the todo list of the latest todos event", () => {
    const transcript = fold([
      { t: "todos", todos: [{ text: "a", state: "done" }], seq: 1 },
      { t: "todos", todos: [{ text: "b", state: "open" }], seq: 2 },
    ]);
    expect(transcript.todos).toEqual([{ text: "b", state: "open" }]);
    expect(transcript.entries).toHaveLength(0);
  });

  it("keeps the memory items of the last completed turn", () => {
    const transcript = fold([
      { t: "reply", done: true, seq: 1, injected: [{ part: "memory", tokens: 300, items: 12 }] },
      { t: "reply", done: true, seq: 2, injected: [{ part: "memory", tokens: 0, items: 0 }] },
    ]);
    expect(transcript.memoryItems).toBe(0);
  });

  it("leaves the memory items unknown when the reply carries no memory block", () => {
    const transcript = fold([
      { t: "reply", done: true, seq: 1, injected: [{ part: "skills", tokens: 40 }] },
    ]);
    expect(transcript.memoryItems).toBeNull();
  });

  it("reads the memory block wherever it sits among the injected blocks", () => {
    const transcript = fold([
      {
        t: "reply",
        done: true,
        seq: 1,
        injected: [
          { part: "skills", tokens: 40, items: 5 },
          { part: "memory", tokens: 300, items: 12 },
        ],
      },
    ]);
    expect(transcript.memoryItems).toBe(12);
  });

  it("starts with no memory count", () => {
    expect(emptyTranscript().memoryItems).toBeNull();
  });

  it("keeps the last completed count while a new turn runs", () => {
    const transcript = fold([
      { t: "reply", done: true, seq: 1, injected: [{ part: "memory", tokens: 300, items: 12 }] },
      { t: "human", who: "alice", text: "encore", seq: 2 },
      { t: "chunk", text: "Oui", seq: 3 },
    ]);
    expect(transcript.memoryItems).toBe(12);
  });

  it("keeps the count across a reset until the next completed turn replaces it", () => {
    const transcript = fold([
      { t: "reply", done: true, seq: 1, injected: [{ part: "memory", tokens: 300, items: 12 }] },
      { t: "reset", seq: 2 },
    ]);
    expect(transcript.memoryItems).toBe(12);
    foldEvent(
      transcript,
      frameOf({
        t: "reply",
        done: true,
        seq: 3,
        injected: [{ part: "memory", tokens: 60, items: 1 }],
      }),
    );
    expect(transcript.memoryItems).toBe(1);
  });

  it("does not open a turn on a frame that is not work", () => {
    const transcript = fold([
      { t: "caught_up", value: "idle", seq: 1 },
      { t: "notice", value: "x", seq: 2 },
      { t: "approval_answered", value: "a1", text: "allow", seq: 3 },
    ]);
    expect(isTurnRunning(transcript)).toBe(false);
  });

  it("records what was authorized, by whom and when, in its place in the turn", () => {
    const transcript = fold([
      { t: "human", who: "alice", text: "go", seq: 1 },
      { t: "approval_subject", value: "a1", text: "Bash(go test)", seq: 2 },
      {
        t: "approval_answered",
        value: "a1",
        text: "once",
        who: "alice",
        origin: "discord",
        at_ms: 8_000,
        seq: 3,
      },
    ]);
    expect(transcript.entries.at(-1)).toMatchObject({
      kind: "grant",
      subject: "Bash(go test)",
      who: "alice",
      origin: "discord",
      at: 8_000,
    });
  });

  it.each([
    ["a refusal", "a1", "deny"],
    ["an answer to an unknown request", "a2", "allow"],
  ])("records no authorization for %s", (_case, value, text) => {
    const transcript = fold([
      { t: "approval_subject", value: "a1", text: "Bash(go test)", seq: 1 },
      { t: "approval_answered", value, text, seq: 2 },
    ]);
    expect(transcript.entries).toEqual([]);
  });

  it("still advances past a frame that changes nothing in the transcript", () => {
    const transcript = emptyTranscript();
    foldEvent(transcript, frameOf({ t: "paused", seq: 4 }));
    expect(transcript.lastSeq).toBe(4);
  });
});

describe("step timing from the daemon", () => {
  it("dates a step from the daemon instant rather than the observation", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      {
        t: "status",
        tool_call: { id: "d", tool: "Bash", state: "started", at: "2026-12-07T10:00:00Z" },
        seq: 1,
      },
      5000,
    );
    expect(transcript.entries[0]).toMatchObject({ since: Date.parse("2026-12-07T10:00:00Z") });
  });

  it("ends a step at the daemon instant of its completion", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      {
        t: "status",
        tool_call: { id: "d", tool: "Bash", state: "started", at: "2026-12-07T10:00:00Z" },
        seq: 1,
      },
      5000,
    );
    foldAt(
      transcript,
      {
        t: "tool_done",
        tool_call: { id: "d", tool: "Bash", state: "succeeded", at: "2026-12-07T10:00:04Z" },
        seq: 2,
      },
      9000,
    );
    expect(transcript.entries[0]).toMatchObject({
      since: Date.parse("2026-12-07T10:00:00Z"),
      endedAt: Date.parse("2026-12-07T10:00:04Z"),
    });
  });

  it("falls back to the observation for the end when no instant is sent", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
      5000,
    );
    foldAt(
      transcript,
      { t: "tool_done", tool_call: { id: "g", tool: "Bash", state: "succeeded" }, seq: 2 },
      9000,
    );
    expect(transcript.entries[0]).toMatchObject({ endedAt: 9000 });
  });

  it("leaves a running step without an end", () => {
    const transcript = fold([
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
    ]);
    expect(transcript.entries[0]).toMatchObject({ endedAt: null });
  });

  it("ends a step first seen already finished at its daemon instant", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      {
        t: "tool_done",
        tool_call: { id: "e", tool: "Bash", state: "succeeded", at: "2026-12-07T10:00:04Z" },
        seq: 1,
      },
      9000,
    );
    expect(transcript.entries[0]).toMatchObject({ endedAt: Date.parse("2026-12-07T10:00:04Z") });
  });

  it("does not date the start of a step first seen already finished", () => {
    const transcript = emptyTranscript();
    foldAt(
      transcript,
      {
        t: "tool_done",
        tool_call: { id: "f", tool: "Bash", state: "succeeded", at: "2026-12-07T10:00:04Z" },
        seq: 1,
      },
      9000,
    );
    expect(transcript.entries[0]).toMatchObject({ since: null });
  });
});

describe("a turn stopped by the daemon", () => {
  const paused = { t: "paused", reason: "cost", seq: 2, at_ms: 7000 };
  const prompt = { t: "human", who: "alice", text: "fix it", seq: 1 };

  it("dates the stop at the daemon instant", () => {
    expect(fold([prompt, paused]).pausedAt).toBe(7000);
  });

  it("no longer counts as running until it is resumed", () => {
    expect(isTurnRunning(fold([prompt]))).toBe(true);
    expect(isTurnRunning(fold([prompt, paused]))).toBe(false);
    expect(isTurnRunning(fold([prompt, paused, { ...prompt, seq: 3 }]))).toBe(true);
  });

  it.each([
    ["a new prompt", { ...prompt, seq: 3 }],
    ["a new step", { t: "status", text: "Read a.go", seq: 3 }],
  ])("forgets the stop once %s arrives", (_, next) => {
    expect(fold([prompt, paused, next]).pausedAt).toBeNull();
  });
});

describe("human turn origin and instant", () => {
  it("keeps the instant and the origin of a human turn in its transcript entry", () => {
    const transcript = fold([
      {
        t: "human",
        seq: 1,
        who: "alice",
        text: "salut",
        attachments: [],
        origin: "discord",
        at_ms: Date.UTC(2026, 11, 16, 14, 2),
      },
    ]);
    expect(transcript.entries[0]).toMatchObject({
      kind: "user",
      author: "alice",
      at: Date.UTC(2026, 11, 16, 14, 2),
      origin: "discord",
    });
  });

  it("marks a human turn delegated only when the daemon flags it", () => {
    const transcript = fold([
      { t: "human", seq: 1, who: "Claude", text: "tâche", attachments: [], delegated: true },
    ]);
    expect(transcript.entries[0]).toMatchObject({ kind: "user", delegated: true });
  });

  it("does not mark a turn delegated because its author is named Claude", () => {
    const transcript = fold([
      { t: "human", seq: 1, who: "Claude", text: "salut", attachments: [] },
    ]);
    expect(transcript.entries[0]).toMatchObject({ kind: "user", delegated: false });
  });

  it("keeps the session and the person behind a human turn", () => {
    const human = { t: "human", who: "handoff", text: "fini", attachments: [] };
    const transcript = fold([
      { ...human, seq: 1, from: "tui" },
      { ...human, seq: 2, author_id: "42" },
    ]);
    expect(transcript.entries).toMatchObject([
      { from: "tui", authorId: null },
      { from: null, authorId: "42" },
    ]);
  });

  it("leaves the instant and the origin unknown when the daemon sends neither", () => {
    const transcript = fold([{ t: "human", seq: 1, who: "alice", text: "salut", attachments: [] }]);
    expect(transcript.entries[0]).toMatchObject({ kind: "user", at: null, origin: null });
  });
});
