import { describe, expect, it } from "vitest";
import { commandArgv } from "./blockArgv";

describe("commandArgv", () => {
  it("writes each param as one flag token and adds the json token last", () => {
    expect(commandArgv(["sessions", "list"], { status: "open" }, true)).toEqual([
      "sessions",
      "list",
      "--status=open",
      "--json",
    ]);
  });

  it("joins a value that starts with a double dash to its flag", () => {
    expect(commandArgv(["sessions", "search"], { query: "--force" }, false)).toEqual([
      "sessions",
      "search",
      "--query=--force",
    ]);
  });

  it("keeps the verb alone when no json is asked and no param is set", () => {
    expect(commandArgv(["health"], {}, false)).toEqual(["health"]);
  });
});
