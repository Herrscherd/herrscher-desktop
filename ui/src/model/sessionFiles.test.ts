import { describe, expect, it } from "vitest";
import { parseSessionFiles } from "./sessionFiles";

describe("session files", () => {
  it("reads the paths the daemon lists and whether the list was cut", () => {
    expect(
      parseSessionFiles(JSON.stringify({ files: ["a.go", "docs/b.md"], truncated: true })),
    ).toEqual({
      files: ["a.go", "docs/b.md"],
      truncated: true,
    });
  });

  it("treats a missing truncated flag as a complete list", () => {
    expect(parseSessionFiles(JSON.stringify({ files: [] }))).toEqual({
      files: [],
      truncated: false,
    });
  });

  it("refuses an answer without a files list", () => {
    expect(parseSessionFiles(JSON.stringify({ truncated: false }))).toBeNull();
    expect(parseSessionFiles("pas du json")).toBeNull();
  });
});
