import { describe, expect, it, vi } from "vitest";
import type { EventFollow } from "../daemon";
import { DaemonClock } from "./clock";
import { Salon } from "./salon.svelte";

interface Opened {
  name: string;
  onLine: (line: string) => void;
  stop: ReturnType<typeof vi.fn>;
}

function fakeOpen() {
  const opened: Opened[] = [];
  const open = (name: string, onLine: (line: string) => void): EventFollow => {
    const stop = vi.fn(async () => true);
    opened.push({ name, onLine, stop });
    return { ended: new Promise(() => {}), stop };
  };
  return { opened, open };
}

function chunk(session: string, text: string, seq: number): string {
  return JSON.stringify({ t: "chunk", text, seq, session });
}

function answerOf(salon: Salon, name: string): string {
  const entry = salon.transcripts[name]?.entries[0];
  return entry !== undefined && entry.kind === "assistant" ? entry.text : "";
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
});
