import { describe, expect, it } from "vitest";
import { DaemonClock } from "./clock";
import { decodeEventLine, type EventFrame } from "./eventFrame";
import { emptyTranscript, foldEvent, type Transcript } from "./events";
import { stepClock } from "./time";
import { finishedSpanMs, runningSpanMs, type ToolEntry } from "./transcript";

const started = Date.parse("2026-12-07T14:00:00Z");
const hour = 3_600_000;

function frameOf(line: object): EventFrame {
  const decoded = decodeEventLine(JSON.stringify(line));
  if (decoded.kind !== "frame") {
    throw new Error(`not a frame: ${decoded.kind}`);
  }
  return decoded.frame;
}

function startedAt(daemonAt: number): EventFrame {
  return frameOf({
    t: "status",
    seq: 1,
    tool_call: { id: "s", tool: "Bash", state: "started", at: new Date(daemonAt).toISOString() },
  });
}

function observe(
  clock: DaemonClock,
  transcript: Transcript,
  frame: EventFrame,
  observedAt: number,
) {
  clock.observe(observedAt, frame.t === "status" ? (frame.toolCall?.at ?? null) : null);
  foldEvent(transcript, frame, clock.at(observedAt));
}

function stepOf(transcript: Transcript): ToolEntry {
  return transcript.entries[0] as ToolEntry;
}

describe("daemon clock, daemon an hour late", () => {
  it("shows the real elapsed time from the first observation, not an hour", () => {
    const clock = new DaemonClock();
    clock.settle();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started);
    const span = runningSpanMs(stepOf(transcript), clock.at(started + 5_000));
    expect(span).toBe(5_000);
    expect(stepClock(span ?? -1)).toBe("0:05");
  });

  it("keeps the offset fixed after the first observation", () => {
    const clock = new DaemonClock();
    clock.settle();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started);
    clock.observe(started + 60_000, started + 60_000 - hour);
    expect(clock.at(started + 65_000)).toBe(started + 65_000 - hour);
  });

  it("gives a finished step its real duration on the same corrected clock", () => {
    const clock = new DaemonClock();
    clock.settle();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started);
    observe(
      clock,
      transcript,
      frameOf({
        t: "tool_done",
        seq: 2,
        tool_call: {
          id: "s",
          tool: "Bash",
          state: "succeeded",
          at: new Date(started - hour + 4_000).toISOString(),
        },
      }),
      started + 4_000,
    );
    expect(finishedSpanMs(stepOf(transcript))).toBe(4_000);
  });
});

describe("daemon clock, daemon 30 s ahead", () => {
  it("does not hold the step at 0:00 while the daemon runs ahead", () => {
    const clock = new DaemonClock();
    clock.settle();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started + 30_000), started);
    const span = runningSpanMs(stepOf(transcript), clock.at(started + 1_000));
    expect(span).toBe(1_000);
    expect(stepClock(span ?? -1)).toBe("0:01");
  });

  it("counts from the step's own start once the daemon instant is known", () => {
    const clock = new DaemonClock();
    clock.settle();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started + 30_000), started);
    expect(runningSpanMs(stepOf(transcript), clock.at(started + 30_000))).toBe(30_000);
  });
});

describe("daemon clock, replayed history", () => {
  it("does not seed the offset from a replayed frame before the stream has caught up", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - 41_000), started);
    expect(clock.at(started + 1_000)).toBe(started + 1_000);
    clock.settle();
    clock.observe(started + 2_000, started + 2_000);
    expect(clock.at(started + 3_000)).toBe(started + 3_000);
  });
});

describe("daemon clock, no instant yet", () => {
  it("reads the local clock until a daemon instant is observed", () => {
    const clock = new DaemonClock();
    clock.settle();
    clock.observe(started, null);
    expect(clock.at(started)).toBe(started);
  });
});
