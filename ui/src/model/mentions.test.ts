import { describe, expect, it } from "vitest";
import { messageParts, plainText, textParts } from "./mentions";

describe("textParts", () => {
  it("marks a mention at the start of the text", () => {
    expect(textParts("@alice bonjour")).toEqual([
      { text: "@alice", mention: true },
      { text: " bonjour", mention: false },
    ]);
  });

  it("leaves the final punctuation out of the mention", () => {
    expect(textParts("regarde @alice.")).toEqual([
      { text: "regarde ", mention: false },
      { text: "@alice", mention: true },
      { text: ".", mention: false },
    ]);
  });

  it("does not take an e-mail address for a mention", () => {
    expect(textParts("écris à bob@example.com")).toEqual([
      { text: "écris à bob@example.com", mention: false },
    ]);
  });

  it("keeps the dots inside a mention", () => {
    expect(textParts("@alice.dev, ok")).toEqual([
      { text: "@alice.dev", mention: true },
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

describe("messageParts", () => {
  it("splits mentions and inline code in one sentence", () => {
    expect(messageParts("@schema-draft garde `legacy.status_v1`, **vite**.")).toEqual([
      { kind: "mention", text: "@schema-draft", name: "schema-draft" },
      { kind: "text", text: " garde " },
      { kind: "code", text: "legacy.status_v1" },
      { kind: "text", text: ", " },
      { kind: "strong", text: "vite" },
      { kind: "text", text: "." },
    ]);
  });

  it("does not see a mention inside code", () => {
    expect(messageParts("`@param name`")).toEqual([{ kind: "code", text: "@param name" }]);
  });
});

describe("plainText", () => {
  it("drops the marks and the line breaks of a quoted message", () => {
    expect(plainText("**Le TUI.**\n\nLis `web/`. ")).toBe("Le TUI. Lis web/.");
  });
});
