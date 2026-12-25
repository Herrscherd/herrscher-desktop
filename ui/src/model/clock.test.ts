import { describe, expect, it } from "vitest";
import { bestSampleLifetimeMs, DaemonClock } from "./clock.svelte";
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
  live: boolean,
) {
  clock.observe(observedAt, frame.t === "status" ? (frame.toolCall?.at ?? null) : null, live);
  foldEvent(transcript, frame, clock.at(observedAt));
}

function stepOf(transcript: Transcript): ToolEntry {
  return transcript.entries[0] as ToolEntry;
}

describe("daemon clock, daemon an hour late", () => {
  it("shows the real elapsed time from the first live observation, not an hour", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started, true);
    const span = runningSpanMs(stepOf(transcript), clock.at(started + 5_000));
    expect(span).toBe(5_000);
    expect(stepClock(span ?? -1)).toBe("0:05");
  });

  it("keeps the offset fixed after the first live observation", () => {
    const clock = new DaemonClock();
    clock.observe(started, started - hour, true);
    clock.observe(started + 60_000, started + 60_000 - hour + 7_000, true);
    expect(clock.at(started + 65_000)).toBe(started + 65_000 - hour);
  });

  it("gives a finished step its real duration on the same corrected clock", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started, true);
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
      true,
    );
    expect(finishedSpanMs(stepOf(transcript))).toBe(4_000);
  });

  it("shows no running time before the offset is known, instead of an hour", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - hour), started, false);
    expect(runningSpanMs(stepOf(transcript), clock.at(started + 5_000))).toBeNull();
  });
});

describe("daemon clock, replayed history", () => {
  it("does not seed the offset from a replayed frame", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started - 41_000), started, false);
    expect(clock.at(started + 1_000)).toBeNull();
  });

  it("reseeds only from a live frame after a reset", () => {
    const clock = new DaemonClock();
    clock.observe(started, started - hour, true);
    clock.reset();
    expect(clock.at(started)).toBeNull();
    clock.observe(started + 2_000, started + 2_000, false);
    expect(clock.at(started + 3_000)).toBeNull();
    clock.observe(started + 2_000, started + 2_000, true);
    expect(clock.at(started + 3_000)).toBe(started + 3_000);
  });
});

describe("daemon clock, daemon 30 s ahead", () => {
  it("does not hold the step at 0:00 while the daemon runs ahead", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started + 30_000), started, true);
    const span = runningSpanMs(stepOf(transcript), clock.at(started + 1_000));
    expect(span).toBe(1_000);
    expect(stepClock(span ?? -1)).toBe("0:01");
  });

  it("counts from the step's own start once the daemon instant is known", () => {
    const clock = new DaemonClock();
    const transcript = emptyTranscript();
    observe(clock, transcript, startedAt(started + 30_000), started, true);
    expect(runningSpanMs(stepOf(transcript), clock.at(started + 30_000))).toBe(30_000);
  });
});

describe("daemon clock, no instant yet", () => {
  it("reads nothing until a live daemon instant is observed", () => {
    const clock = new DaemonClock();
    clock.observe(started, null, true);
    expect(clock.at(started)).toBeNull();
  });
});

function sample(
  sentAt: number,
  roundTrip: number,
  daemonAt: number,
  probe: "shallow" | "deep" = "shallow",
) {
  return { sentAt, receivedAt: sentAt + roundTrip, daemonAt, probe };
}

describe("daemon clock, round-trip measurement", () => {
  it("places the daemon instant at the middle of the round trip", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 200, started - hour + 100));
    expect(clock.at(started + 200)).toBe(started + 200 - hour);
  });

  it("bounds the error by half the round trip", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 80, started));
    expect(clock.uncertaintyMs).toBe(40);
  });

  it("keeps the sample with the smallest round trip", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 200, started - hour));
    clock.measure(sample(started + 10_000, 60, started + 10_030 - hour));
    expect(clock.uncertaintyMs).toBe(30);
    expect(clock.at(started + 10_030)).toBe(started + 10_030 - hour);
  });

  it("does not replace the best sample with a slower one", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 60, started + 30 - hour));
    clock.measure(sample(started + 10_000, 200, started + 10_100 - hour + 50));
    expect(clock.at(started + 10_030)).toBe(started + 10_030 - hour);
    expect(clock.uncertaintyMs).toBe(30);
  });

  it("keeps a best sample younger than its lifetime against a slower one", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 40, started + 20 - hour));
    const later = started + bestSampleLifetimeMs - 1_000;
    clock.measure(sample(later, 200, later + 100 - hour));
    expect(clock.uncertaintyMs).toBe(20);
    expect(clock.at(started + 20)).toBe(started + 20 - hour);
  });

  it("replaces a best sample older than its lifetime with a slower one", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 40, started + 20 - hour));
    const later = started + bestSampleLifetimeMs + 1_000;
    clock.measure(sample(later, 200, later + 100 - hour));
    expect(clock.uncertaintyMs).toBe(100);
    expect(clock.at(later + 100)).toBe(later + 100 - hour);
  });

  it("replaces the best sample when the wall clock has moved back", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 40, started + 20 - hour));
    const back = started - 60_000;
    clock.measure(sample(back, 200, back + 100 - hour));
    expect(clock.uncertaintyMs).toBe(100);
  });

  it("calibrates on a slow link and bounds the error by its half round trip", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 900, started + 450 - hour));
    expect(clock.at(started + 450)).toBe(started + 450 - hour);
    expect(clock.uncertaintyMs).toBe(450);
  });

  it("replaces a slow first sample with a faster one", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 900, started + 450 - hour));
    clock.measure(sample(started + 10_000, 40, started + 10_020 - hour));
    expect(clock.at(started + 10_020)).toBe(started + 10_020 - hour);
    expect(clock.uncertaintyMs).toBe(20);
  });

  it("ignores a deep probe", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 40, started - hour, "deep"));
    expect(clock.at(started)).toBeNull();
  });

  it("replaces an event seed with a measured sample", () => {
    const clock = new DaemonClock();
    clock.observe(started, started - 2 * hour, true);
    clock.measure(sample(started, 20, started + 10 - hour));
    expect(clock.at(started + 10)).toBe(started + 10 - hour);
  });

  it("forgets its sample on reset", () => {
    const clock = new DaemonClock();
    clock.measure(sample(started, 20, started - hour));
    clock.reset();
    expect(clock.at(started)).toBeNull();
    expect(clock.uncertaintyMs).toBeNull();
  });
});
