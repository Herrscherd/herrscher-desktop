import { describe, expect, it } from "vitest";
import { changedLines } from "./agentSoul";

describe("changedLines", () => {
  it("is empty when the draft equals the saved soul", () => {
    expect(changedLines("# Rin\nune ligne", "# Rin\nune ligne")).toEqual([]);
  });

  it("numbers the lines that differ, counting from 1", () => {
    expect(changedLines("a\nb\nc", "a\nB\nc")).toEqual([2]);
  });

  it("counts the lines added at the end", () => {
    expect(changedLines("a", "a\nb\nc")).toEqual([2, 3]);
  });

  it("counts the lines removed at the end", () => {
    expect(changedLines("a\nb", "a")).toEqual([2]);
  });
});
