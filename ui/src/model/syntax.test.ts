import { describe, expect, it } from "vitest";
import { type CodeRun, codeRuns, grammarOf, highlighterOf } from "./syntax";

function coloured(source: string, path: string): Pick<CodeRun, "kind" | "text">[] {
  return codeRuns(source, grammarOf(path)).filter((run) => run.kind !== "plain");
}

describe("codeRuns", () => {
  it("colore les mots clés et les chaînes d'une ligne Go", () => {
    expect(codeRuns('\tif msg.Kind == "" {', grammarOf("core/contracts/schema.go"))).toEqual([
      { kind: "plain", text: "\t" },
      { kind: "keyword", text: "if" },
      { kind: "plain", text: " msg.Kind == " },
      { kind: "string", text: '""' },
      { kind: "plain", text: " {" },
    ]);
  });

  it("ne prend pas un mot clé dans un nom plus long, une chaîne ou un commentaire", () => {
    expect(coloured('returned := mapOf("if nil") // for nil', "a.go")).toEqual([
      { kind: "string", text: '"if nil"' },
      { kind: "comment", text: "// for nil" },
    ]);
  });

  it("garde une adresse dans sa chaîne au lieu d'ouvrir un commentaire", () => {
    expect(coloured('const home = "https://exemple.fr";', "a.ts")).toEqual([
      { kind: "keyword", text: "const" },
      { kind: "string", text: '"https://exemple.fr"' },
    ]);
  });

  it("rend tout le texte, quel que soit le langage", () => {
    const lines = [
      'a := `x` + "y',
      'let s: &\'static str = "é";',
      "x = '#pas un commentaire' # commentaire",
      "",
      "\t\t",
    ];
    for (const line of lines) {
      for (const path of ["a.go", "a.rs", "a.py", "a.ts", "a.md"]) {
        expect(
          codeRuns(line, grammarOf(path))
            .map((run) => run.text)
            .join(""),
        ).toBe(line);
      }
    }
  });

  it("laisse sans couleur un fichier dont le langage est inconnu", () => {
    expect(grammarOf("NOTES.md")).toBeNull();
    expect(grammarOf("constructor")).toBeNull();
    expect(codeRuns("if nil", null)).toEqual([{ kind: "plain", text: "if nil" }]);
  });
});

describe("highlighterOf", () => {
  it("ne recolore pas une ligne déjà vue du même fichier", () => {
    const highlight = highlighterOf("schema.go");
    const first = highlight("return nil");
    expect(first).toEqual(codeRuns("return nil", grammarOf("schema.go")));
    expect(highlight("return nil")).toBe(first);
  });
});
