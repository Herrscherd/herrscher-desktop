import { describe, expect, it } from "vitest";
import { learnReadArgv, learnWriteArgv, parseLearnSetting } from "./learn";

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

describe("learn argv", () => {
  it("reads the variable through the environment verb", () => {
    expect(learnReadArgv()).toEqual(["env", "get", "TERMINAL_LEARN"]);
  });

  it("writes the variable through the environment verb", () => {
    expect(learnWriteArgv(false)).toEqual(["env", "set", "--key=TERMINAL_LEARN", "--value=false"]);
    expect(learnWriteArgv(true)).toEqual(["env", "set", "--key=TERMINAL_LEARN", "--value=true"]);
  });
});
