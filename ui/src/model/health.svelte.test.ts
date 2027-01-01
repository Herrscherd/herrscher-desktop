import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { HealthSource } from "./health.svelte";

const daemon = vi.hoisted(() => ({
  runCommand: vi.fn(),
}));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const healthyCheck = {
  group: "backends",
  name: "claude",
  state: "ok",
};

const discordCheck = {
  group: "gateways",
  name: "discord",
  display_name: "Discord",
  state: "ok",
};

const selfToolsCheck = {
  group: "core",
  name: "self-tools",
  state: "ok",
  self_tools: { enabled: true, exposure: "core", tools: 12, schema_bytes: 14200 },
};

function healthJson(checks: object[] = [healthyCheck], version = "0.22.0"): string {
  return JSON.stringify({ pid: 4242, version, socket: "/run/x.sock", checks });
}

function replyWith(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function refusedWith(reason: string): CommandOutcome {
  return { ok: true, reply: { kind: "refused", reason, notice: null } };
}

function unreachable(): CommandOutcome {
  return { ok: false, failure: { code: "daemon_unreachable", detail: "" } };
}

describe("HealthSource", () => {
  let source: HealthSource;

  beforeEach(() => {
    daemon.runCommand.mockReset();
    source = new HealthSource();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shares one request between reads that overlap", async () => {
    let answer: (outcome: CommandOutcome) => void = () => {};
    daemon.runCommand.mockReturnValueOnce(
      new Promise<CommandOutcome>((resolve) => {
        answer = resolve;
      }),
    );
    const first = source.readSnapshot("en");
    const second = source.readGatewayChecks("en");
    answer(replyWith(healthJson([healthyCheck, discordCheck])));
    const [firstRead, secondRead] = await Promise.all([first, second]);
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
    expect(firstRead.ok && firstRead.value.daemon.version).toBe("0.22.0");
    expect(secondRead).toEqual({
      ok: true,
      value: [{ name: "discord", displayName: "Discord", state: "ok", account: "", detail: null }],
    });
  });

  it("asks the daemon again once the previous request has settled", async () => {
    daemon.runCommand.mockResolvedValue(replyWith(healthJson()));
    await source.readSnapshot("en");
    await source.readSnapshot("en");
    expect(daemon.runCommand).toHaveBeenCalledTimes(2);
  });

  it("asks the daemon again after a failed read, and takes the answer of the retry", async () => {
    daemon.runCommand
      .mockResolvedValueOnce(unreachable())
      .mockResolvedValueOnce(replyWith(healthJson()));
    const failed = await source.readSnapshot("en");
    const retried = await source.readSnapshot("en");
    expect(failed.ok).toBe(false);
    expect(daemon.runCommand).toHaveBeenCalledTimes(2);
    expect(retried.ok).toBe(true);
    expect(retried.ok && retried.value.daemon.version).toBe("0.22.0");
  });

  it("clears the fault once a later read succeeds", async () => {
    daemon.runCommand
      .mockResolvedValueOnce(unreachable())
      .mockResolvedValueOnce(replyWith(healthJson()));
    await source.readSnapshot("en");
    expect(source.fault).not.toBeNull();
    await source.readSnapshot("en");
    expect(source.fault).toBeNull();
  });

  it("keeps the last good snapshot and records the fault when a later read fails", async () => {
    daemon.runCommand.mockResolvedValueOnce(replyWith(healthJson([discordCheck])));
    await source.refresh("en");
    daemon.runCommand.mockResolvedValueOnce(unreachable());
    const read = await source.readSnapshot("en");
    expect(read).toEqual({
      ok: false,
      failure: { code: "daemon_unreachable", detail: "" },
    });
    expect(source.snapshot?.checks.map((check) => check.name)).toEqual(["discord"]);
    expect(source.fault).toEqual({
      kind: "failed",
      failure: { code: "daemon_unreachable", detail: "" },
    });
  });

  it("reports a refused reply as a refusal, with its reason", async () => {
    daemon.runCommand.mockResolvedValueOnce(refusedWith("daemon busy"));
    const read = await source.readSnapshot("en");
    expect(read).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "daemon busy" },
    });
    expect(source.fault).toEqual({ kind: "refused", reason: "daemon busy" });
    expect(source.snapshot).toBeNull();
  });

  it("treats a reply without a daemon version as unreadable", async () => {
    daemon.runCommand.mockResolvedValueOnce(replyWith(healthJson([healthyCheck], "")));
    const read = await source.readSnapshot("en");
    expect(read).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "health" },
    });
    expect(source.snapshot).toBeNull();
  });

  it("derives the kinds of one group from the snapshot", async () => {
    daemon.runCommand.mockResolvedValueOnce(replyWith(healthJson([healthyCheck, discordCheck])));
    const read = await source.readKinds("en", "backends");
    expect(read).toEqual({
      ok: true,
      value: [{ name: "claude", displayName: "", state: "ok", detail: null, remedy: null }],
    });
  });

  it("reads the self tools block, and reports a broken one as unreadable", async () => {
    daemon.runCommand.mockResolvedValueOnce(replyWith(healthJson([selfToolsCheck])));
    expect(await source.readSelfTools("en")).toEqual({
      ok: true,
      value: {
        kind: "present",
        facts: {
          enabled: true,
          exposure: "core",
          tools: 12,
          schemaBytes: 14200,
          tokens: null,
          agents: [],
          defaultUse: false,
        },
      },
    });

    daemon.runCommand.mockResolvedValueOnce(
      replyWith(
        healthJson([
          {
            ...selfToolsCheck,
            self_tools: { enabled: "yes", exposure: "core", tools: 1, schema_bytes: 1 },
          },
        ]),
      ),
    );
    expect(await source.readSelfTools("en")).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "health" },
    });
  });
});
