import { describe, expect, it } from "vitest";
import { argvOf, pluginArgv } from "./argv";
import { family, flag, list, number, text } from "./declare";

const probe = family("probe", { json: true }).with({ params: { name: text(true) } });

const search = probe.read("search", () => null, {
  params: { limit: number(), tags: list(), raw: flag(), query: text() },
});

describe("argvOf", () => {
  it("writes each named value as one token and appends json last", () => {
    expect(argvOf(search, { name: "rin", limit: 3, tags: ["a", "b"], raw: true })).toEqual([
      "probe",
      "search",
      "--name=rin",
      "--limit=3",
      "--tags=a,b",
      "--raw",
      "--json",
    ]);
  });

  it("keeps a value that starts with a double dash inside its flag token", () => {
    expect(argvOf(search, { name: "--force", query: "--x" })).toEqual([
      "probe",
      "search",
      "--name=--force",
      "--query=--x",
      "--json",
    ]);
  });

  it("drops an absent optional flag and a false boolean", () => {
    expect(argvOf(search, { name: "rin", raw: false })).toEqual([
      "probe",
      "search",
      "--name=rin",
      "--json",
    ]);
  });

  it("refuses a parameter the verb does not declare", () => {
    expect(() => argvOf(search, { name: "rin", ghost: "x" } as never)).toThrow(/ghost/);
  });

  it("refuses a call that omits a required parameter", () => {
    expect(() => argvOf(search, { limit: 1 } as never)).toThrow(/name/);
  });

  it("refuses an operand that begins with a double dash", () => {
    const withOperand = probe.act("ref", { operands: ["ref"] as const });
    expect(() => argvOf(withOperand, {}, ["--bad"])).toThrow(/operand/);
  });

  it("keeps a single-dash value as an operand and as a named value", () => {
    const withOperand = probe.act("ref", { operands: ["ref"] as const });
    expect(argvOf(withOperand, { name: "rin" }, ["-5"])).toEqual([
      "probe",
      "ref",
      "-5",
      "--name=rin",
    ]);
    expect(argvOf(search, { name: "rin", query: "-5" })).toEqual([
      "probe",
      "search",
      "--name=rin",
      "--query=-5",
      "--json",
    ]);
  });

  it("leaves --json out of a verb declared without it", () => {
    const removal = probe.act("rm", { params: { name: text(true) } });
    expect(argvOf(removal, { name: "rin" })).toEqual(["probe", "rm", "--name=rin"]);
  });

  it("refuses a closed verb that was built outside the declaration registry", () => {
    const rogue = { path: ["probe", "rogue"], params: {}, operands: [], json: false, open: false };
    expect(() => argvOf(rogue as never, {})).toThrow(/not declared/);
  });
});

describe("pluginArgv", () => {
  it("sends a plugin parameter named operands as a named flag, never as an operand list", () => {
    expect(pluginArgv(["plugin", "run"], { operands: "--rm", x: "1" }, false)).toEqual([
      "plugin",
      "run",
      "--operands=--rm",
      "--x=1",
    ]);
  });

  it("passes through every named value of a plugin verb in the given order", () => {
    expect(pluginArgv(["gallery", "list"], { status: "open", limit: "2" }, true)).toEqual([
      "gallery",
      "list",
      "--status=open",
      "--limit=2",
      "--json",
    ]);
  });

  it("leaves --json out of a plugin verb that does not ask for it", () => {
    expect(pluginArgv(["gallery", "list"], { status: "open" }, false)).toEqual([
      "gallery",
      "list",
      "--status=open",
    ]);
  });

  it("keeps the bare verb when no json is asked and no param is set", () => {
    expect(pluginArgv(["health"], {}, false)).toEqual(["health"]);
  });
});
