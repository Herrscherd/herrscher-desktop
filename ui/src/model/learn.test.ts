import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { learnReadingOutcome, parseLearnSetting, setLearnSetting } from "./learn";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

beforeEach(() => {
  daemon.runCommand.mockReset();
  daemon.runCommand.mockResolvedValue({
    ok: true,
    reply: { kind: "done", text: "", notice: null, output: null },
  });
});

describe("argv émis par le réglage d'apprentissage", () => {
  it.each([
    [true, ["env", "set", "--key=TERMINAL_LEARN", "--value=true"]],
    [false, ["env", "set", "--key=TERMINAL_LEARN", "--value=false"]],
  ])("writes the setting %s through the environment verb", async (enabled, expected) => {
    await setLearnSetting(enabled, "fr");
    expect(daemon.runCommand).toHaveBeenCalledWith(expected, "fr");
  });
});

const refused = (reason: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "refused", reason, notice: null },
});

const done = (text: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "done", text, notice: null, output: null },
});

describe("parseLearnSetting", () => {
  it("learns when the variable is not set in the environment file", () => {
    expect(parseLearnSetting("")).toBe(true);
  });

  it("reads a disabled variable as off", () => {
    expect(parseLearnSetting("TERMINAL_LEARN=false")).toBe(false);
  });

  it("reads an enabled variable as on", () => {
    expect(parseLearnSetting("TERMINAL_LEARN=1")).toBe(true);
  });

  it("answers the default for a value that is not a boolean", () => {
    expect(parseLearnSetting("TERMINAL_LEARN=peut-etre")).toBe(true);
  });

  it("ignores other variables in the reply", () => {
    expect(parseLearnSetting("TERMINAL_EXTRACTOR=default\nTERMINAL_LEARN=0")).toBe(false);
  });
});

describe("learnReadingOutcome", () => {
  it("reads a variable the file does not set as on, in French", () => {
    expect(
      learnReadingOutcome(refused("le fichier de réglages ne règle pas cette variable")),
    ).toEqual({
      ok: true,
      value: true,
    });
  });

  it("reads a variable the file does not set as on, in English", () => {
    expect(learnReadingOutcome(refused("the settings file does not set this variable"))).toEqual({
      ok: true,
      value: true,
    });
  });

  it("keeps any other refusal as an error", () => {
    expect(learnReadingOutcome(refused("the daemon has no settings file"))).toEqual({
      ok: false,
      failure: { code: "command_refused", detail: "the daemon has no settings file" },
    });
  });

  it("keeps a refusal that only starts with an unset reason as an error", () => {
    expect(
      learnReadingOutcome(
        refused("le fichier de réglages ne règle pas cette variable, voir la doc"),
      ),
    ).toEqual({
      ok: false,
      failure: {
        code: "command_refused",
        detail: "le fichier de réglages ne règle pas cette variable, voir la doc",
      },
    });
  });

  it("reads the value of a variable the file sets", () => {
    expect(learnReadingOutcome(done("TERMINAL_LEARN=false"))).toEqual({ ok: true, value: false });
  });

  it("reads a done reply whose text matches an unset reason as the reply text", () => {
    expect(learnReadingOutcome(done("the settings file does not set this variable"))).toEqual({
      ok: true,
      value: true,
    });
  });

  it("reads the variable line of a done reply that repeats an unset reason", () => {
    expect(
      learnReadingOutcome(
        done("the settings file does not set this variable\nTERMINAL_LEARN=false"),
      ),
    ).toEqual({ ok: true, value: false });
  });

  it("passes a transport failure through", () => {
    const failure = { code: "daemon_unreachable", detail: "" } as const;
    expect(learnReadingOutcome({ ok: false, failure })).toEqual({ ok: false, failure });
  });
});
