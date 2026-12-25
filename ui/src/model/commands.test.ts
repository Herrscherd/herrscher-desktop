import { describe, expect, it } from "vitest";
import { type DaemonVerb, isSafeReadVerb, parseDaemonVerbs, verbUsage } from "./commands";

const overview = { path: ["session", "overview"], help: "Overview", tool: false };

const accounts = {
  path: ["session", "accounts"],
  help: "Accounts",
  params: [{ Name: "name", Help: "session", Required: true, ValueRequired: true }],
};

const nameOption = { Name: "name", Help: "", Required: false, ValueRequired: true };
const jsonFlag = { Name: "json", Help: "", Required: false, ValueRequired: false };

function verb(path: string[], params: DaemonVerb["params"] = []): DaemonVerb {
  return { path, help: "", params, tool: false };
}

describe("parseDaemonVerbs", () => {
  it("reads the path, help, parameters and tool flag of each verb", () => {
    expect(parseDaemonVerbs(JSON.stringify([overview, accounts]))).toEqual([
      { path: ["session", "overview"], help: "Overview", params: [], tool: false },
      {
        path: ["session", "accounts"],
        help: "Accounts",
        params: [
          { name: "name", help: "session", required: true, valueRequired: true, operand: false },
        ],
        tool: false,
      },
    ]);
  });

  it("accepts an empty catalogue", () => {
    expect(parseDaemonVerbs("[]")).toEqual([]);
  });

  it("defaults the optional fields that the daemon omits", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["commands"] }]))).toEqual([
      { path: ["commands"], help: "", params: [], tool: false },
    ]);
  });

  it("rejects text that is not JSON", () => {
    expect(parseDaemonVerbs("commands: ok")).toBeNull();
  });

  it("rejects a catalogue that is not an array", () => {
    expect(parseDaemonVerbs(JSON.stringify({ commands: [overview] }))).toBeNull();
  });

  it("rejects a row that is not an object", () => {
    expect(parseDaemonVerbs(JSON.stringify([overview, "session overview"]))).toBeNull();
  });

  it("rejects a verb without a path", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ help: "no path" }]))).toBeNull();
  });

  it("rejects an empty path", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: [] }]))).toBeNull();
  });

  it("rejects a path segment that is not a non-empty string", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["session", ""] }]))).toBeNull();
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["session", 3] }]))).toBeNull();
  });

  it("rejects a help text that is not a string", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], help: 1 }]))).toBeNull();
  });

  it("rejects a tool flag that is not a boolean", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], tool: "yes" }]))).toBeNull();
  });

  it("rejects parameters that are not a list", () => {
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params: {} }]))).toBeNull();
  });

  it("rejects a parameter without a name", () => {
    const params = [{ Help: "", Required: false, ValueRequired: false }];
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params }]))).toBeNull();
  });

  it("rejects a parameter with an empty name", () => {
    const params = [{ Name: "", Help: "", Required: false, ValueRequired: false }];
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params }]))).toBeNull();
  });

  it("rejects a parameter whose flags are not booleans", () => {
    const params = [{ Name: "n", Help: "", Required: "true", ValueRequired: false }];
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params }]))).toBeNull();
    const missing = [{ Name: "n", Help: "", Required: false }];
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params: missing }]))).toBeNull();
  });

  it("marks a parameter that is written without its name", () => {
    const params = [{ ...nameOption, Operand: true }];
    expect(parseDaemonVerbs(JSON.stringify([{ path: ["a"], params }]))?.[0]?.params).toEqual([
      { name: "name", help: "", required: false, valueRequired: true, operand: true },
    ]);
  });

  it("rejects the whole catalogue when one verb is malformed", () => {
    expect(parseDaemonVerbs(JSON.stringify([overview, { help: "broken" }]))).toBeNull();
  });
});

describe("verbUsage", () => {
  it("prints a verb without parameters as its path", () => {
    expect(verbUsage(verb(["session", "overview"]))).toBe("session overview");
  });

  it("prints a required parameter with its value", () => {
    expect(verbUsage(verb(["session", "accounts"], accounts.params.map(toParam)))).toBe(
      "session accounts --name <name>",
    );
  });

  it("brackets an optional parameter that takes a value", () => {
    expect(verbUsage(verb(["host", "check"], [toParam(nameOption)]))).toBe(
      "host check [--name <name>]",
    );
  });

  it("brackets an optional flag without a value", () => {
    expect(verbUsage(verb(["host", "check"], [toParam(jsonFlag)]))).toBe("host check [--json]");
  });
});

describe("isSafeReadVerb", () => {
  it("runs session overview, which takes no argument", () => {
    expect(isSafeReadVerb(verb(["session", "overview"]))).toBe(true);
  });

  it("keeps a verb with parameters out of blind runs", () => {
    expect(isSafeReadVerb(verb(["session", "overview"], [toParam(jsonFlag)]))).toBe(false);
  });

  it("keeps other verbs out of blind runs, even read-only ones", () => {
    expect(isSafeReadVerb(verb(["host", "check"]))).toBe(false);
    expect(isSafeReadVerb(verb(["role", "list"]))).toBe(false);
  });

  it("compares the path segment by segment, not as a joined string", () => {
    expect(isSafeReadVerb(verb(["session overview"]))).toBe(false);
    expect(isSafeReadVerb(verb(["session", "overview", "extra"]))).toBe(false);
  });
});

function toParam(param: { Name: string; Help: string; Required: boolean; ValueRequired: boolean }) {
  return {
    name: param.Name,
    help: param.Help,
    required: param.Required,
    valueRequired: param.ValueRequired,
    operand: false,
  };
}
