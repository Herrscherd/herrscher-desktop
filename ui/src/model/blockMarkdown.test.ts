import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./blockMarkdown";

describe("parseMarkdown", () => {
  it("reads a heading by its number of hashes, capped at level three", () => {
    expect(parseMarkdown("# Un\n\n#### Quatre")).toEqual([
      { kind: "heading", level: 1, inlines: [{ kind: "text", text: "Un" }] },
      { kind: "heading", level: 3, inlines: [{ kind: "text", text: "Quatre" }] },
    ]);
  });

  it("joins the lines of one paragraph and splits paragraphs on a blank line", () => {
    expect(parseMarkdown("une\nligne\n\nautre")).toEqual([
      { kind: "paragraph", inlines: [{ kind: "text", text: "une ligne" }] },
      { kind: "paragraph", inlines: [{ kind: "text", text: "autre" }] },
    ]);
  });

  it("groups consecutive bullets into one list", () => {
    expect(parseMarkdown("- a\n* b\n\nfin")).toEqual([
      {
        kind: "list",
        items: [[{ kind: "text", text: "a" }], [{ kind: "text", text: "b" }]],
      },
      { kind: "paragraph", inlines: [{ kind: "text", text: "fin" }] },
    ]);
  });

  it("keeps markup it does not know as plain text", () => {
    expect(parseMarkdown("<script>x</script>")).toEqual([
      { kind: "paragraph", inlines: [{ kind: "text", text: "<script>x</script>" }] },
    ]);
  });
});

describe("parseInline", () => {
  it("reads strong, emphasis and inline code between plain runs", () => {
    expect(parseInline("a **gras** et *italique* et `code` fin")).toEqual([
      { kind: "text", text: "a " },
      { kind: "strong", text: "gras" },
      { kind: "text", text: " et " },
      { kind: "em", text: "italique" },
      { kind: "text", text: " et " },
      { kind: "code", text: "code" },
      { kind: "text", text: " fin" },
    ]);
  });

  it("leaves an unmatched marker as text", () => {
    expect(parseInline("2 * 3 = 6")).toEqual([{ kind: "text", text: "2 * 3 = 6" }]);
  });
});
