import { describe, expect, it } from "vitest";
import { diffLines } from "./blockDiff";

describe("diffLines", () => {
  it("marks each line of a unified diff by its prefix", () => {
    const source = ["--- a/x", "+++ b/x", "@@ -1 +1 @@", "-old", "+new", " same"].join("\n");
    expect(diffLines(source).map((line) => line.kind)).toEqual([
      "meta",
      "meta",
      "hunk",
      "removed",
      "added",
      "context",
    ]);
  });

  it("keeps a file header apart from a removed line that starts with dashes", () => {
    expect(diffLines("---")[0]?.kind).toBe("meta");
  });

  it("keeps every line, empty ones included", () => {
    expect(diffLines("a\n\nb")).toHaveLength(3);
  });
});
