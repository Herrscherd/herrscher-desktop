import { describe, expect, it } from "vitest";
import {
  type DiffOp,
  diffPreview,
  diffSize,
  parseProposals,
  parseSkillChange,
  patchLines,
  previewLineLimit,
  type SkillDiffFile,
} from "./skillProposals";

function file(name: string, ops: string, extra: Partial<SkillDiffFile> = {}): SkillDiffFile {
  return {
    file: name,
    state: "modified",
    section: "",
    binary: false,
    truncated: false,
    lines: [...ops].map((op, index) => ({ op: op as DiffOp, text: `${name}${index}` })),
    ...extra,
  };
}

describe("parseProposals", () => {
  it("keeps a skill with an unreadable proposal once, next to the readable ones", () => {
    expect(
      parseProposals(
        JSON.stringify({
          proposals: [{ skill: "rust-book", id: 1, base: 14, author: "local", agent: "Rin" }],
          unreadable: [
            { skill: "a", id: 1 },
            { skill: "a", id: 2 },
          ],
        }),
      ),
    ).toEqual({
      pending: [{ skill: "rust-book", id: "1", base: 14, author: "Rin", session: "", note: "" }],
      unreadable: ["a"],
    });
  });

  it("reads the null lists the daemon sends when nothing waits", () => {
    expect(parseProposals('{"proposals":null,"unreadable":null}')).toEqual({
      pending: [],
      unreadable: [],
    });
  });
});

describe("parseSkillChange", () => {
  it("shows only the checks it can name", () => {
    const change = parseSkillChange(
      '{"skill":"a","id":1,"current":3,"files":null,"checks":["secrets","colour"]}',
    );
    expect(change).toMatchObject({ current: 3, files: [], checks: ["secrets"] });
  });

  it("refuses a change that names no proposal", () => {
    expect(parseSkillChange('{"files":[]}')).toBeNull();
  });
});

describe("diffSize", () => {
  it("adds the lines of every file", () => {
    expect(diffSize([file("a", "++- "), file("b", "+~-")])).toEqual({
      files: 2,
      added: 3,
      removed: 2,
      partial: false,
    });
  });

  it.each(["truncated", "binary"])("says the count is partial when a file is %s", (field) => {
    expect(diffSize([file("a", "+", { [field]: true })]).partial).toBe(true);
  });
});

describe("diffPreview", () => {
  it("shows the first passage of the busiest file", () => {
    const preview = diffPreview([file("a", "+"), file("b", " -++~+++")]);
    expect(preview?.file).toBe("b");
    expect(preview?.lines.map((line) => line.op).join("")).toBe(" -++");
  });

  it("skips a gap that opens the file", () => {
    expect(
      diffPreview([file("a", "~+ ~+")])
        ?.lines.map((line) => line.op)
        .join(""),
    ).toBe("+ ");
  });

  it("stops a long passage at the limit", () => {
    expect(diffPreview([file("a", "+".repeat(40))])?.lines).toHaveLength(previewLineLimit);
  });

  it("has nothing to show without a file", () => {
    expect(diffPreview([])).toBeNull();
  });
});

describe("patchLines", () => {
  it("keeps the sign of each line and names the gaps", () => {
    expect(patchLines(file("a", "+~"), "@@ a", "…").map(({ kind, text }) => [kind, text])).toEqual([
      ["hunk", "@@ a"],
      ["added", "+ a0"],
      ["meta", "…"],
    ]);
  });
});
