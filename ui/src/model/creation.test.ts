import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { loadAgents, loadModels, loadScopedApprovalRules } from "./creation";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", () => daemon);

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("loadModels", () => {
  it("asks the daemon for the model list as JSON", async () => {
    daemon.runCommand.mockResolvedValue(
      done(JSON.stringify({ models: [{ id: "opus", vendor: "anthropic" }] })),
    );
    const listing = await loadModels("fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(["models", "list", "--json"], "fr");
    expect(listing).toEqual({
      ok: true,
      items: [{ id: "opus", label: "opus", vendor: "anthropic", efforts: [], contextWindow: 0 }],
    });
  });

  it("reports a refused reply as a command the daemon refused", async () => {
    daemon.runCommand.mockResolvedValue({
      ok: true,
      reply: { kind: "refused", reason: "no models", notice: null },
    });
    expect(await loadModels("en")).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "no models" },
    });
  });

  it("reports an unreadable reply with the source named", async () => {
    daemon.runCommand.mockResolvedValue(done("oops"));
    expect(await loadModels("en")).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "models list" },
    });
  });

  it("passes a transport failure through", async () => {
    const failure = { code: "daemon_unreachable", detail: "" } as const;
    daemon.runCommand.mockResolvedValue({ ok: false, failure });
    expect(await loadModels("en")).toEqual({ ok: false, failure });
  });
});

describe("loadAgents", () => {
  it("asks the daemon for the agent list as JSON", async () => {
    daemon.runCommand.mockResolvedValue(done(JSON.stringify([{ name: "reviewer" }])));
    const listing = await loadAgents("en");
    expect(daemon.runCommand).toHaveBeenCalledWith(["agent", "list", "--json"], "en");
    expect(listing).toEqual({
      ok: true,
      items: [{ name: "reviewer", tags: [], backend: "" }],
    });
  });

  it("reports an unreadable reply with the source named", async () => {
    daemon.runCommand.mockResolvedValue(done("{}"));
    expect(await loadAgents("en")).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "agent list" },
    });
  });
});

describe("loadScopedApprovalRules", () => {
  it("reads the rules of open sessions four at a time", async () => {
    const sessions = Array.from({ length: 9 }, (_, index) => ({
      name: `s${index}`,
      status: "running",
    }));
    let inFlight = 0;
    let peak = 0;
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      if (argv[0] === "session") {
        return done(JSON.stringify(sessions));
      }
      if (argv[0] === "approve" && argv[2]?.startsWith("--session=")) {
        inFlight += 1;
        peak = Math.max(peak, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return done(JSON.stringify([]));
      }
      return done(JSON.stringify([]));
    });
    const reading = await loadScopedApprovalRules("en");
    expect(reading.ok).toBe(true);
    expect(peak).toBe(4);
    expect(daemon.runCommand).toHaveBeenCalledTimes(2 + sessions.length);
  });
});
