import { describe, expect, it } from "vitest";
import { decodeEventLine, type EventFrame } from "./eventFrame";
import { emptyTranscript, foldEvent, isTurnRunning, type Transcript, turnElapsed } from "./events";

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
      { t: "human", who: "shan", text: "fix it", seq: 1 },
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

  it("does not open a turn on a frame that is not work", () => {
    const transcript = fold([
      { t: "caught_up", value: "idle", seq: 1 },
      { t: "notice", value: "x", seq: 2 },
      { t: "approval_answered", value: "a1", text: "allow", seq: 3 },
    ]);
    expect(transcript.turn).toBeNull();
    expect(isTurnRunning(transcript)).toBe(false);
  });

  it("still advances past a frame that changes nothing in the transcript", () => {
    const transcript = emptyTranscript();
    foldEvent(transcript, frameOf({ t: "paused", seq: 4 }));
    expect(transcript.lastSeq).toBe(4);
  });
});

describe("turnElapsed", () => {
  it("measures the running turn from the first event observed in it", () => {
    const transcript = emptyTranscript();
    foldAt(transcript, { t: "human", text: "first", seq: 1 }, 1000);
    foldAt(transcript, { t: "reply", done: true, seq: 2 }, 5000);
    foldAt(transcript, { t: "human", text: "second", seq: 3 }, 9000);
    expect(turnElapsed(transcript, 12_000)).toBe(3000);
  });

  it("keeps the start of the turn across its streamed events", () => {
    const transcript = emptyTranscript();
    foldAt(transcript, { t: "human", text: "go", seq: 1 }, 1000);
    foldAt(transcript, { t: "thinking", text: "…", seq: 2 }, 4000);
    foldAt(transcript, { t: "chunk", text: "Hi", seq: 3 }, 6000);
    expect(turnElapsed(transcript, 8000)).toBe(7000);
  });

  it("measures nothing once the turn is over", () => {
    const transcript = emptyTranscript();
    foldAt(transcript, { t: "human", text: "go", seq: 1 }, 1000);
    foldAt(transcript, { t: "reply", done: true, seq: 2 }, 5000);
    expect(turnElapsed(transcript, 6000)).toBeNull();
  });

  it("measures nothing when the start of the turn was not observed", () => {
    const transcript = fold([{ t: "human", text: "go", seq: 1 }]);
    expect(turnElapsed(transcript, 6000)).toBeNull();
  });
});
