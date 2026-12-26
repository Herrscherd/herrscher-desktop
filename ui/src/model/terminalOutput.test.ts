import { describe, expect, it } from "vitest";
import { terminalLines } from "./terminalOutput";

const escapeCode = String.fromCharCode(27);

describe("terminal output", () => {
  it("colours the text between two codes and carries a colour to the next line", () => {
    expect(terminalLines(`a${escapeCode}[32mb\nc${escapeCode}[0md`)).toEqual([
      [
        { text: "a", ink: "plain" },
        { text: "b", ink: "ok" },
      ],
      [
        { text: "c", ink: "ok" },
        { text: "d", ink: "plain" },
      ],
    ]);
  });

  it("drops the cursor moves and window titles it cannot draw", () => {
    const bell = String.fromCharCode(7);
    const shown = terminalLines(`${escapeCode}[2K${escapeCode}]0;title${bell}ok`);
    expect(shown).toEqual([[{ text: "ok", ink: "plain" }]]);
  });

  it("keeps the last state of a line redrawn in place", () => {
    expect(terminalLines("10 %\r100 %\r\n")).toEqual([[{ text: "100 %", ink: "plain" }], []]);
  });
});
