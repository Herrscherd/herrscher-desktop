import { describe, expect, it } from "vitest";
import { commandArgv, flagArg } from "./blockArgv";

describe("flagArg", () => {
  it("writes a value after its flag", () => {
    expect(flagArg("status", "open")).toEqual(["--status", "open"]);
  });

  it("joins a value that starts with a double dash to its flag", () => {
    expect(flagArg("query", "--force")).toEqual(["--query=--force"]);
  });
});

describe("commandArgv", () => {
  it("adds the json token after the verb when the view asks for it", () => {
    expect(commandArgv(["sessions", "list"], { status: "open" }, true)).toEqual([
      "sessions",
      "list",
      "--json",
      "--status",
      "open",
    ]);
  });

  it("keeps the verb alone when no json is asked and no param is set", () => {
    expect(commandArgv(["health"], {}, false)).toEqual(["health"]);
  });
});
