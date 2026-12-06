import { describe, expect, it } from "vitest";
import {
  emptyTranscript,
  foldEvent,
  isTurnRunning,
  parseEvent,
  type Transcript,
  turnElapsed,
} from "./events";

function fold(lines: object[]): Transcript {
  const transcript = emptyTranscript();
  for (const line of lines) {
    const event = parseEvent(JSON.stringify(line));
    if (event) {
      foldEvent(transcript, event);
    }
  }
  return transcript;
}

describe("parseEvent", () => {
  it("refuses a line that is not an event", () => {
    expect(parseEvent("not json")).toBeNull();
    expect(parseEvent("{}")).toBeNull();
    expect(parseEvent("[]")).toBeNull();
  });

  it("drops a tool call without id or known state", () => {
    expect(
      parseEvent(JSON.stringify({ t: "status", tool_call: { tool: "Read", state: "started" } }))
        ?.toolCall,
    ).toBeNull();
    expect(
      parseEvent(JSON.stringify({ t: "status", tool_call: { id: "a", state: "odd" } }))?.toolCall,
    ).toBeNull();
  });
});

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
    const started = parseEvent(
      JSON.stringify({
        t: "status",
        tool_call: { id: "g", tool: "Bash", state: "started" },
        seq: 1,
      }),
    );
    if (started) {
      foldEvent(transcript, started, 5000);
    }
    expect(transcript.entries[0]).toMatchObject({ since: 5000 });
  });

  it("keeps the start of a step when it ends", () => {
    const transcript = emptyTranscript();
    const started = parseEvent(
      JSON.stringify({
        t: "status",
        tool_call: { id: "g", tool: "Bash", state: "started" },
        seq: 1,
      }),
    );
    const done = parseEvent(
      JSON.stringify({
        t: "tool_done",
        tool_call: { id: "g", tool: "Bash", state: "succeeded" },
        seq: 2,
      }),
    );
    if (started && done) {
      foldEvent(transcript, started, 5000);
      foldEvent(transcript, done, 9000);
    }
    expect(transcript.entries[0]).toMatchObject({ state: "succeeded", since: 5000 });
  });

  it("leaves a step undated when no time was observed", () => {
    const transcript = fold([
      { t: "status", tool_call: { id: "g", tool: "Bash", state: "started" }, seq: 1 },
    ]);
    expect(transcript.entries[0]).toMatchObject({ since: null });
  });
});

function foldAt(transcript: Transcript, line: object, observedAt: number) {
  const event = parseEvent(JSON.stringify(line));
  if (event) {
    foldEvent(transcript, event, observedAt);
  }
}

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
