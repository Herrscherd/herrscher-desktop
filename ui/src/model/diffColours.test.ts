import { describe, expect, it } from "vitest";
import { type DiffSide, lineColours } from "./diffColours";
import { patchLines } from "./review";

function kinds(patch: string[], side: DiffSide): string[] {
  const lines = patchLines(patch.join("\n"));
  const colours = lineColours(lines, "schema.go");
  return lines.map((line) =>
    colours(line, side)
      .map((run) => run.kind)
      .join(" "),
  );
}

describe("lineColours", () => {
  it("suit un commentaire ouvert plus haut dans le bloc", () => {
    expect(kinds(["@@ -1,3 +1,3 @@", " /* if", " nil", " fin */"], "new")).toEqual([
      "plain",
      "comment",
      "comment",
      "comment",
    ]);
  });

  it("oublie au bloc suivant ce que le précédent a laissé ouvert", () => {
    expect(kinds(["@@ -1 +1 @@", " /* if", "@@ -9 +9 @@", " return"], "new")).toEqual([
      "plain",
      "comment",
      "plain",
      "keyword",
    ]);
  });

  it("lit l'ancien et le nouveau texte chacun avec son propre état", () => {
    const patch = ["@@ -1,3 +1,3 @@", "-/* if", "+return", " return", " fin */ return"];
    expect(kinds(patch, "new")).toEqual([
      "plain",
      "comment",
      "keyword",
      "keyword",
      "plain keyword",
    ]);
    expect(kinds(patch, "old")).toEqual([
      "plain",
      "comment",
      "keyword",
      "comment",
      "comment plain keyword",
    ]);
  });

  it("colore une ligne demandée avant celles qui la précèdent", () => {
    const lines = patchLines(["@@ -1,2 +1,2 @@", " /* if", " nil"].join("\n"));
    const last = lines.at(-1);
    expect(last && lineColours(lines, "schema.go")(last, "new")).toEqual([
      { kind: "comment", text: "nil" },
    ]);
  });
});
