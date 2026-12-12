import { describe, expect, it, vi } from "vitest";
import type { EventFollow, FollowEnd } from "../daemon";
import { DaemonClock } from "./clock";
import { Salon } from "./salon.svelte";

const started = Date.parse("2026-12-07T14:00:00Z");
const hour = 3_600_000;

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
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead", "inventaire"]);
    opened.find((follow) => follow.name === "lead")?.onLine(chunk("lead", "bonjour", 1));
    opened.find((follow) => follow.name === "inventaire")?.onLine(chunk("inventaire", "liste", 1));
    expect(answerOf(salon, "lead")).toBe("bonjour");
    expect(answerOf(salon, "inventaire")).toBe("liste");
  });

  it("opens one follow per agent and does not reopen one already followed", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead"]);
    salon.sync(["lead", "relecture"]);
    expect(opened.map((follow) => follow.name)).toEqual(["lead", "relecture"]);
  });

  it("stops the follow and drops the transcript of an agent that leaves the list", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead", "inventaire"]);
    salon.sync(["lead"]);
    expect(opened.find((follow) => follow.name === "inventaire")?.stop).toHaveBeenCalledOnce();
    expect(opened.find((follow) => follow.name === "lead")?.stop).not.toHaveBeenCalled();
    expect(Object.keys(salon.transcripts)).toEqual(["lead"]);
  });

  it("stops every follow when closed", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead", "inventaire"]);
    salon.close();
    expect(opened.every((follow) => follow.stop.mock.calls.length === 1)).toBe(true);
    expect(salon.following).toEqual([]);
  });

  it("ignores a line stamped with another session", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["inventaire"]);
    opened[0]?.onLine(chunk("lead", "pas pour toi", 1));
    expect(salon.transcripts.inventaire?.entries).toEqual([]);
  });

  it("ignores a line from a follow that was stopped and restarted under the same name", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead"]);
    const stale = opened[0];
    salon.sync([]);
    salon.sync(["lead"]);
    stale?.onLine(chunk("lead", "ancien", 1));
    expect(salon.transcripts.lead?.entries).toEqual([]);
  });

  it("resets the daemon clock when a follow opens", () => {
    const clock = new DaemonClock();
    clock.observe(started, started - hour, true);
    const { open } = fakeOpen();
    const salon = new Salon(clock, open);
    salon.sync(["lead"]);
    expect(clock.at(started)).toBeNull();
  });

  it("does not seed the clock from the replay of a new follow while another is live", () => {
    const clock = new DaemonClock();
    const { opened, open } = fakeOpen();
    const salon = new Salon(clock, open);
    salon.sync(["lead"]);
    opened[0]?.onLine(caughtUp("lead"));
    salon.sync(["lead", "relecture"]);
    opened[1]?.onLine(startedStep("relecture", started - 41_000));
    expect(clock.at(started)).toBeNull();
  });

  it("reopens a failed follow after a bounded delay and says so", async () => {
    vi.useFakeTimers();
    try {
      const { opened, open } = fakeOpen();
      const salon = new Salon(new DaemonClock(), open);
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
      const salon = new Salon(new DaemonClock(), open);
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

  it("reads an agent as working only while its turn is open", () => {
    const { opened, open } = fakeOpen();
    const salon = new Salon(new DaemonClock(), open);
    salon.sync(["lead"]);
    opened[0]?.onLine(chunk("lead", "bon", 1));
    expect(salon.isWorking("lead")).toBe(true);
    opened[0]?.onLine(replyDone("lead", 2));
    expect(salon.isWorking("lead")).toBe(false);
  });
});
