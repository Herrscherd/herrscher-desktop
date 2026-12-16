import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = new URL(".", import.meta.url).pathname;
const tokenSheet = "theme.css";

function styledFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return styledFiles(path);
    return /\.(svelte|css)$/.test(entry) && entry !== tokenSheet ? [path] : [];
  });
}

const colourLiteral = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\(/g;
const sizedDeclaration =
  /(^|[\s;{"'`])((?:font-size|font|(?:padding|margin)(?:-[a-z]+)*|gap|row-gap|column-gap))(\s*:\s*)([^;{}"'\n]*)/gm;
const pixelLength = /(?<![\w.-])-?\d*\.?\d+px\b/;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

function colourOffenders(path: string, text: string): string[] {
  return [...text.matchAll(colourLiteral)].map(
    (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0]}`,
  );
}

function sizeOffenders(path: string, text: string): string[] {
  return [...text.matchAll(sizedDeclaration)]
    .filter(([, , , , value = ""]) => pixelLength.test(value))
    .map(
      (match) => `${relative(sourceRoot, path)}:${lineOf(text, match.index)} ${match[0].trim()}`,
    );
}

function offendersOf(check: (path: string, text: string) => string[]): string[] {
  return styledFiles(sourceRoot).flatMap((path) => check(path, readFileSync(path, "utf8")));
}

describe("tokens de design dans les composants", () => {
  it("n'écrit aucune couleur littérale hors de la feuille de tokens", () => {
    expect(offendersOf(colourOffenders)).toEqual([]);
  });

  it("n'écrit aucune taille de police, marge, padding ou gap en px hors de la feuille de tokens", () => {
    expect(offendersOf(sizeOffenders)).toEqual([]);
  });
});
