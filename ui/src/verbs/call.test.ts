import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { act, list, pluginAct, pluginCall, pluginRead, pluginReply, read, reply } from "./call";
import { family, text } from "./declare";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const probe = family("probe");
const listing = probe.read("list", { json: true, params: { name: text() } });
const removal = probe.act("rm", { params: { name: text(true) } });

const done = (body: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text: body, notice: null, output: null },
});

const refused = (reason: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "refused", reason, notice: null },
});

const unreachable: CommandOutcome = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "socket" },
};

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("reply", () => {
  it("sends the verb's argv, json last, in the given language", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    await reply(listing, { name: "rin" }, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(["probe", "list", "--name=rin", "--json"], "fr");
  });
});

describe("read", () => {
  it("returns the parsed value of a done reply", async () => {
    daemon.runCommand.mockResolvedValue(done("3"));
    expect(await read(listing, {}, "fr", (body) => Number(body))).toEqual({ ok: true, value: 3 });
  });

  it("reports an unparsable reply as reply_unreadable under the verb path", async () => {
    daemon.runCommand.mockResolvedValue(done("???"));
    expect(await read(listing, {}, "fr", () => null)).toEqual({
      ok: false,
      failure: { code: "reply_unreadable", detail: "probe list" },
    });
  });

  it("reports a refusal as command_refused without parsing", async () => {
    daemon.runCommand.mockResolvedValue(refused("no such agent"));
    const parse = vi.fn(() => 1);
    expect(await read(listing, {}, "fr", parse)).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "no such agent" },
    });
    expect(parse).not.toHaveBeenCalled();
  });

  it("passes a daemon failure through", async () => {
    daemon.runCommand.mockResolvedValue(unreachable);
    expect(await read(listing, {}, "fr", () => 1)).toEqual({
      ok: false,
      failure: { code: "daemon_unreachable", detail: "socket" },
    });
  });
});

describe("list", () => {
  it("returns the parsed items of a done reply", async () => {
    daemon.runCommand.mockResolvedValue(done("a,b"));
    expect(await list(listing, {}, "fr", (body) => body.split(","))).toEqual({
      ok: true,
      items: ["a", "b"],
    });
  });

  it("passes a refusal through as command_refused", async () => {
    daemon.runCommand.mockResolvedValue(refused("busy"));
    expect(await list(listing, {}, "fr", (body) => body.split(","))).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "busy" },
    });
  });
});

describe("act", () => {
  it("returns null when the daemon completes the verb", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    expect(await act(removal, { name: "rin" }, "fr")).toBeNull();
  });

  it("returns a refusal as command_refused", async () => {
    daemon.runCommand.mockResolvedValue(refused("in use"));
    expect(await act(removal, { name: "rin" }, "fr")).toEqual({
      code: "command_refused",
      detail: "in use",
    });
  });

  it("returns a daemon failure", async () => {
    daemon.runCommand.mockResolvedValue(unreachable);
    expect(await act(removal, { name: "rin" }, "fr")).toEqual({
      code: "daemon_unreachable",
      detail: "socket",
    });
  });

  it("sends no --json for an act verb", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    await act(removal, { name: "rin" }, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(["probe", "rm", "--name=rin"], "fr");
  });
});

describe("plugin calls", () => {
  it("sends --json for a plugin read that asks for it", async () => {
    daemon.runCommand.mockResolvedValue(done("1"));
    await pluginRead(pluginCall(["gallery", "list"], { status: "open" }, true), "fr", () => 1);
    expect(daemon.runCommand).toHaveBeenCalledWith(
      ["gallery", "list", "--status=open", "--json"],
      "fr",
    );
  });

  it("sends no --json for a plugin read that does not ask for it", async () => {
    daemon.runCommand.mockResolvedValue(done("1"));
    await pluginRead(pluginCall(["gallery", "list"], { status: "open" }, false), "fr", () => 1);
    expect(daemon.runCommand).toHaveBeenCalledWith(["gallery", "list", "--status=open"], "fr");
  });

  it("sends the plugin reply exactly as its call describes", async () => {
    daemon.runCommand.mockResolvedValue(done("ok"));
    const outcome = await pluginReply(pluginCall(["gallery", "rm"], { id: "3" }, false), "en");
    expect(outcome).toEqual(done("ok"));
    expect(daemon.runCommand).toHaveBeenCalledWith(["gallery", "rm", "--id=3"], "en");
  });

  it("returns null when a plugin action completes", async () => {
    daemon.runCommand.mockResolvedValue(done(""));
    expect(await pluginAct(pluginCall(["gallery", "rm"], { id: "3" }, false), "fr")).toBeNull();
  });

  it("returns the daemon failure of a plugin action", async () => {
    daemon.runCommand.mockResolvedValue(unreachable);
    expect(await pluginAct(pluginCall(["gallery", "rm"], { id: "3" }, false), "fr")).toEqual({
      code: "daemon_unreachable",
      detail: "socket",
    });
  });
});
