import { describe, expect, it } from "vitest";
import { textParts } from "./mentions";

describe("textParts", () => {
  it("marks a mention at the start of the text", () => {
    expect(textParts("@shan bonjour")).toEqual([
      { text: "@shan", mention: true },
      { text: " bonjour", mention: false },
    ]);
  });

  it("leaves the final punctuation out of the mention", () => {
    expect(textParts("regarde @shan.")).toEqual([
      { text: "regarde ", mention: false },
      { text: "@shan", mention: true },
      { text: ".", mention: false },
    ]);
  });

  it("does not take an e-mail address for a mention", () => {
    expect(textParts("écris à bob@example.com")).toEqual([
      { text: "écris à bob@example.com", mention: false },
    ]);
  });

  it("keeps the dots inside a mention", () => {
    expect(textParts("@shan.dev, ok")).toEqual([
      { text: "@shan.dev", mention: true },
      { text: ", ok", mention: false },
    ]);
  });

  it("ignores an at sign that is not followed by a name", () => {
    expect(textParts("prix @ 3 €")).toEqual([{ text: "prix @ 3 €", mention: false }]);
  });

  it("returns nothing for an empty text", () => {
    expect(textParts("")).toEqual([]);
  });
});
