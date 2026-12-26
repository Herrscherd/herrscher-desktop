import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { argvOfCall, pluginRead } from "../verbs/call";
import { bareStudio } from "./agentStudio";
import { writeAgent } from "./agentWrite";
import { BotBench } from "./botBench.svelte";

vi.mock("./agentWrite", () => ({ writeAgent: vi.fn() }));
vi.mock("../verbs/call", async (original) => ({
  ...(await original<typeof import("../verbs/call")>()),
  pluginRead: vi.fn(),
}));

const write = vi.mocked(writeAgent);
const daemon = new Map<string, string>();
let stop = () => {};

async function settle() {
  flushSync();
  await new Promise((done) => setTimeout(done, 0));
  flushSync();
}

async function mounted(announced: ("showBot" | "writeBot")[] = ["showBot", "writeBot"]) {
  let bench!: BotBench;
  stop = $effect.root(() => {
    bench = new BotBench({
      language: "fr",
      online: () => true,
      shown: () => true,
      studio: () => ({ ...bareStudio, announced: new Set(announced) }),
      agent: () => "Rin",
      gateways: () =>
        ["discord", "telegram"].map((kind) => ({ kind, linked: true, conversations: [] })),
    });
    $effect(() => {
      void bench.bot;
    });
  });
  await settle();
  return bench;
}

beforeEach(() => {
  daemon.set("discord", "Rin");
  daemon.set("telegram", "Rin");
  write.mockReset();
  vi.mocked(pluginRead).mockImplementation(async (call, _language, decode) => {
    const gateway = argvOfCall(call)
      .find((arg) => arg.startsWith("--gateway="))
      ?.slice("--gateway=".length);
    const profile = { nickname: daemon.get(gateway ?? "") };
    const value = decode(JSON.stringify({ gateway, active: true, profile }));
    if (value === null) {
      throw new Error("unreadable bot");
    }
    return { ok: true, value };
  });
});

afterEach(() => stop());

describe("BotBench", () => {
  it("keeps what is typed while a save is under way", async () => {
    const bench = await mounted();
    write.mockImplementation(async () => {
      daemon.set("discord", "Rin 2");
      bench.change({ about: "Relit" });
      return { ok: true };
    });
    bench.change({ nickname: "Rin 2" });
    await bench.save();
    await settle();
    expect(bench.settings?.nickname).toBe("Rin 2");
    expect(bench.pending).toEqual({ about: "Relit" });
  });

  it("keeps the draft and the refusal of a save the daemon turned down", async () => {
    const bench = await mounted();
    write.mockResolvedValue({ ok: false, refused: "trop long" });
    bench.change({ nickname: "Rin 2" });
    await bench.save();
    expect(bench.pending).toEqual({ nickname: "Rin 2" });
    expect(bench.refusal).toEqual({ ok: false, refused: "trop long" });
  });

  it("keeps one draft per gateway", async () => {
    const bench = await mounted();
    bench.change({ nickname: "Rin 2" });
    bench.pick("telegram");
    await settle();
    expect(bench.dirty).toBe(false);
    bench.pick("discord");
    await settle();
    expect(bench.pending).toEqual({ nickname: "Rin 2" });
  });

  it("says a daemon cannot save instead of sending the change", async () => {
    const bench = await mounted(["showBot"]);
    bench.change({ nickname: "Rin 2" });
    await bench.save();
    expect(bench.problem).toBe("agents.bots.unwritable");
    expect(write).not.toHaveBeenCalled();
  });
});
