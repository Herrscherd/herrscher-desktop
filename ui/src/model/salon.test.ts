import { describe, expect, it, vi } from "vitest";
import type { EventFollow, FollowEnd } from "../daemon";
import { DaemonClock } from "./clock.svelte";
import { Salon } from "./salon.svelte";

const started = Date.parse("2026-12-07T14:00:00Z");

interface Opened {
  name: string;
  onLine: (line: string) => void;
  stop: ReturnType<typeof vi.fn>;
  finish: (end: FollowEnd) => void;
}

function fakeOpen() {
  const opened: Opened[] = [];
  const open = (name: string, onLine: (line: string) => void): EventFollow => {
    const stop = vi.fn(async () => true);
    let finish: (end: FollowEnd) => void = () => {};
    const ended = new Promise<FollowEnd>((resolve) => {
      finish = resolve;
    });
    opened.push({ name, onLine, stop, finish });
    return { ended, stop };
  };
  return { opened, open };
}

function chunk(session: string, text: string, seq: number): string {
  return JSON.stringify({ t: "chunk", text, seq, session });
}

function caughtUp(session: string): string {
  return JSON.stringify({ t: "caught_up", value: "idle", seq: 0, session });
}

function replyDone(session: string, seq: number): string {
  return JSON.stringify({ t: "reply", text: "", done: true, cost: 0, seq, session });
}

function startedStep(session: string, daemonAt: number): string {
  return JSON.stringify({
    t: "status",
    seq: 1,
    session,
    tool_call: { id: "s", tool: "Bash", state: "started", at: new Date(daemonAt).toISOString() },
  });
}

function recordingClocks() {
  const clocks = new Map<string, DaemonClock>();
  const newClock = (name: string): DaemonClock => {
    const clock = new DaemonClock();
    clocks.set(name, clock);
    return clock;
  };
  return { clocks, newClock };
}

function answerOf(salon: Salon, name: string): string {
  const entry = salon.transcripts[name]?.entries[0];
  return entry !== undefined && entry.kind === "assistant" ? entry.text : "";
}

const failure: FollowEnd = { kind: "failed", code: "pipe_broken", detail: "coupé" };

async function flush() {
  for (let tick = 0; tick < 5; tick++) {
    await Promise.resolve();
  }
}

describe("Salon", () => {
  it("follows each agent in its own transcript", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead", "inventaire"]);
    opened.find((follow) => follow.name === "lead")?.onLine(chunk("lead", "bonjour", 1));
    opened.find((follow) => follow.name === "inventaire")?.onLine(chunk("inventaire", "liste", 1));
    expect(answerOf(salon, "lead")).toBe("bonjour");
    expect(answerOf(salon, "inventaire")).toBe("liste");
  });

  it("opens one follow per agent and does not reopen one already followed", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead"]);
    salon.sync(["lead", "relecture"]);
    expect(opened.map((follow) => follow.name)).toEqual(["lead", "relecture"]);
  });

  it("stops the follow and drops the transcript of an agent that leaves the list", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead", "inventaire"]);
    salon.sync(["lead"]);
    expect(opened.find((follow) => follow.name === "inventaire")?.stop).toHaveBeenCalledOnce();
    expect(opened.find((follow) => follow.name === "lead")?.stop).not.toHaveBeenCalled();
    expect(Object.keys(salon.transcripts)).toEqual(["lead"]);
  });

  it("stops every follow when closed", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead", "inventaire"]);
    salon.close();
    expect(opened.every((follow) => follow.stop.mock.calls.length === 1)).toBe(true);
    expect(salon.following).toEqual([]);
  });

  it("ignores a line stamped with another session", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["inventaire"]);
    opened[0]?.onLine(chunk("lead", "pas pour toi", 1));
    expect(salon.transcripts.inventaire?.entries).toEqual([]);
  });

  it("ignores a line from a follow that was stopped and restarted under the same name", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead"]);
    const stale = opened[0];
    salon.sync([]);
    salon.sync(["lead"]);
    stale?.onLine(chunk("lead", "ancien", 1));
    expect(salon.transcripts.lead?.entries).toEqual([]);
  });

  it("gives each follow its own daemon clock, so a new follow cannot clear another one's offset", () => {
    vi.useFakeTimers();
    vi.setSystemTime(started);
    try {
      const { clocks, newClock } = recordingClocks();
      const { opened, open } = fakeOpen();
      const salon = new Salon(open, newClock);
      salon.sync(["lead"]);
      opened[0]?.onLine(caughtUp("lead"));
      opened[0]?.onLine(startedStep("lead", started - 4_000));
      expect(clocks.get("lead")?.at(started)).toBe(started - 4_000);
      salon.sync(["lead", "relecture"]);
      expect(clocks.get("relecture")).not.toBe(clocks.get("lead"));
      expect(clocks.get("lead")?.at(started)).toBe(started - 4_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not seed a new follow's clock from its replay while another follow is live", () => {
    const { clocks, newClock } = recordingClocks();
    const { opened, open } = fakeOpen();
    const salon = new Salon(open, newClock);
    salon.sync(["lead"]);
    opened[0]?.onLine(caughtUp("lead"));
    salon.sync(["lead", "relecture"]);
    opened[1]?.onLine(startedStep("relecture", started - 41_000));
    expect(clocks.get("relecture")?.at(started)).toBeNull();
  });

  it("gives a reopened follow a clock that is not calibrated yet", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(started);
    try {
      const { clocks, newClock } = recordingClocks();
      const { opened, open } = fakeOpen();
      const salon = new Salon(open, newClock);
      salon.sync(["lead"]);
      opened[0]?.onLine(caughtUp("lead"));
      opened[0]?.onLine(startedStep("lead", started - 4_000));
      opened[0]?.finish(failure);
      await flush();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(opened.map((follow) => follow.name)).toEqual(["lead", "lead"]);
      expect(clocks.get("lead")?.at(started)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not reopen a follow left on purpose, even when a reopening was pending", async () => {
    vi.useFakeTimers();
    try {
      const { opened, open } = fakeOpen();
      const salon = new Salon(open);
      salon.sync(["lead"]);
      opened[0]?.finish(failure);
      await flush();
      expect(salon.links.lead).toBe("reconnecting");
      salon.sync([]);
      await vi.advanceTimersByTimeAsync(16_000);
      expect(opened.map((follow) => follow.name)).toEqual(["lead"]);
      expect(salon.links.lead).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reopens a failed follow after a bounded delay and says so", async () => {
    vi.useFakeTimers();
    try {
      const { opened, open } = fakeOpen();
      const salon = new Salon(open);
      salon.sync(["lead"]);
      opened[0]?.finish(failure);
      await flush();
      expect(salon.links.lead).toBe("reconnecting");
      await vi.advanceTimersByTimeAsync(1_000);
      expect(opened.map((follow) => follow.name)).toEqual(["lead", "lead"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives up after the retry cap and says so", async () => {
    vi.useFakeTimers();
    try {
      const { opened, open } = fakeOpen();
      const salon = new Salon(open);
      salon.sync(["lead"]);
      for (let attempt = 0; attempt < 6; attempt++) {
        opened.at(-1)?.finish(failure);
        await flush();
        await vi.advanceTimersByTimeAsync(16_000);
      }
      expect(opened).toHaveLength(6);
      expect(salon.links.lead).toBe("lost");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stamps each entry with the arrival of the frame that created it, not of the frames that extend it", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead", "inventaire"]);
    opened[0]?.onLine(chunk("lead", "bon", 1));
    opened[1]?.onLine(chunk("inventaire", "liste", 1));
    opened[0]?.onLine(chunk("lead", "jour", 2));
    expect(Object.values(salon.arrivals.lead ?? {})).toEqual([1]);
    expect(Object.values(salon.arrivals.inventaire ?? {})).toEqual([2]);
  });

  it("keeps the local arrival order of an agent across a replay after a reconnection", async () => {
    vi.useFakeTimers();
    try {
      const { opened, open } = fakeOpen();
      const salon = new Salon(open);
      salon.sync(["lead"]);
      opened[0]?.onLine(chunk("lead", "bon", 1));
      const key = salon.transcripts.lead?.entries[0]?.key ?? "";
      opened[0]?.finish(failure);
      await flush();
      await vi.advanceTimersByTimeAsync(1_000);
      opened[1]?.onLine(caughtUp("lead"));
      opened[1]?.onLine(chunk("lead", "bon", 1));
      expect(salon.transcripts.lead?.entries[0]?.key).toBe(key);
      expect(salon.arrivals.lead?.[key]).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads an agent as working only while its turn is open", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(open);
    salon.sync(["lead"]);
    opened[0]?.onLine(chunk("lead", "bon", 1));
    expect(salon.isWorking("lead")).toBe(true);
    opened[0]?.onLine(replyDone("lead", 2));
    expect(salon.isWorking("lead")).toBe(false);
  });
});
