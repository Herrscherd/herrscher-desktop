import { describe, expect, it } from "vitest";
import { fileDraftAt, fileStartAt, fileToken, pathParts } from "./fileMention";

describe("the @ token", () => {
  it("opens at the start of the message and after a blank", () => {
    expect(fileDraftAt("@src", 4)).toEqual({ start: 0, end: 4, query: "src" });
    expect(fileDraftAt("voir @src", 9)).toEqual({ start: 5, end: 9, query: "src" });
    expect(fileDraftAt("voir\n@src", 9)).toEqual({ start: 5, end: 9, query: "src" });
  });

  it("does not open inside a word such as an address or a package version", () => {
    expect(fileDraftAt("mail@example.com", 16)).toBeNull();
    expect(fileStartAt("paquet a@1.2", 12)).toBeNull();
  });

  it("keeps path characters of every language and stops at a blank or a second @", () => {
    expect(fileDraftAt("@docs/été-1.md", 14)).toEqual({
      start: 0,
      end: 14,
      query: "docs/été-1.md",
    });
    expect(fileDraftAt("@a b", 4)).toBeNull();
    expect(fileDraftAt("@a@b", 4)).toBeNull();
  });

  it("extends the token past the caret through the rest of the path", () => {
    expect(fileDraftAt("voir @sr c", 7)).toEqual({ start: 5, end: 8, query: "sr" });
  });

  it("writes the path as one token", () => {
    expect(fileToken("core/contracts/schema.go")).toBe("@core/contracts/schema.go");
  });
});

describe("the row of a file", () => {
  it("splits the name from its folder and marks the found part in both", () => {
    expect(pathParts("core/contracts/schema.go", "sch")).toEqual({
      name: [
        { text: "sch", matched: true },
        { text: "ema.go", matched: false },
      ],
      folder: [{ text: "core/contracts/", matched: false }],
    });
  });

  it("marks a match that runs across the folder and the name", () => {
    expect(pathParts("core/contracts/schema.go", "contracts/sc")).toEqual({
      name: [
        { text: "sc", matched: true },
        { text: "hema.go", matched: false },
      ],
      folder: [
        { text: "core/", matched: false },
        { text: "contracts/", matched: true },
      ],
    });
  });

  it("leaves a path whole when nothing is found", () => {
    expect(pathParts("a/b.ts", "zz")).toEqual({
      name: [{ text: "b.ts", matched: false }],
      folder: [{ text: "a/", matched: false }],
    });
  });
});
