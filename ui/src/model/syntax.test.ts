import { describe, expect, it } from "vitest";
import { type CodeRun, type CodeSpan, grammarOf, scanLine } from "./syntax";

function codeRuns(source: string, path: string): CodeRun[] {
  return scanLine(source, grammarOf(path), null).runs;
}

function colouredBlock(source: string, path: string): Pick<CodeRun, "kind" | "text">[][] {
  let open: CodeSpan | null = null;
  return source.split("\n").map((line) => {
    const scanned = scanLine(line, grammarOf(path), open);
    open = scanned.open;
    return scanned.runs.filter((run) => run.kind !== "plain");
  });
}

function coloured(source: string, path: string): Pick<CodeRun, "kind" | "text">[] {
  return codeRuns(source, path).filter((run) => run.kind !== "plain");
}

describe("scanLine", () => {
  it("colore les mots clés et les chaînes d'une ligne Go", () => {
    expect(codeRuns('\tif msg.Kind == "" {', "core/contracts/schema.go")).toEqual([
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
          codeRuns(line, path)
            .map((run) => run.text)
            .join(""),
        ).toBe(line);
      }
    }
  });

  it("laisse sans couleur un fichier dont le langage est inconnu", () => {
    expect(grammarOf("NOTES.md")).toBeNull();
    expect(grammarOf("constructor")).toBeNull();
    expect(codeRuns("if nil", "NOTES.md")).toEqual([{ kind: "plain", text: "if nil" }]);
  });

  it.each([
    ["un commentaire", "a.go", "/* if\nnil\nfin */ return", "comment", "return"],
    ["une chaîne brute Go", "a.go", "`if \\\nnil\nfin` return", "string", "return"],
    ["un gabarit JavaScript", "a.ts", "`if \\`\nnull\nfin` return", "string", "return"],
    ["une chaîne Rust", "a.rs", '"if \\"\nfn\nfin" return', "string", "return"],
    ["une chaîne brute Rust", "a.rs", 'r#"if "\nfn\nfin"# return', "string", "return"],
    ["un docstring Python", "a.py", '"""if "\nNone\nfin""" return', "string", "return"],
    ["une chaîne du shell", "a.sh", "'if \\\nfi\nfin' return", "string", "return"],
  ])("garde %s ouvert d'une ligne à la suivante", (_name, path, source, kind, keyword) => {
    const [first = "", second = "", last = ""] = source.split("\n");
    expect(colouredBlock(source, path)).toEqual([
      [{ kind, text: first }],
      [{ kind, text: second }],
      [
        { kind, text: last.slice(0, last.indexOf(" return")) },
        { kind: "keyword", text: keyword },
      ],
    ]);
  });

  it("n'emporte pas sur la ligne suivante un guillemet seul qui ne peut pas s'y fermer", () => {
    expect(colouredBlock('l"avis\nreturn "ok"', "a.go")).toEqual([
      [],
      [
        { kind: "keyword", text: "return" },
        { kind: "string", text: '"ok"' },
      ],
    ]);
  });
});
