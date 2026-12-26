import { describe, expect, it } from "vitest";
import { soulChange, soulLines } from "./agentSoul";

describe("lignes modifiées de l’âme", () => {
  it.each([
    ["un texte identique", "a\nb\nc", "a\nb\nc", [], 0],
    ["une ligne réécrite", "a\nb\nc", "a\nB\nc", [2], 1],
    ["deux lignes ajoutées à la fin", "a", "a\nb\nc", [2, 3], 2],
    ["une ligne supprimée, sans ligne à marquer", "a\nb", "a", [], 1],
    ["une ligne insérée en tête, sans marquer la suite", "a\nb\nc", "z\na\nb\nc", [1], 1],
    ["deux réécritures séparées", "a\nb\nc\nd", "A\nb\nc\nD", [1, 4], 2],
    ["une insertion et une suppression séparées", "a\nb\nc\nd", "a\nz\nb\nc", [2], 2],
  ])("compte %s", (_, saved, draft, lines, count) => {
    expect(soulChange(saved, draft)).toEqual({ lines, count });
  });
});

describe("lecture des lignes de l’âme", () => {
  it.each([
    ["# Rin", [{ kind: "title", text: "# Rin" }]],
    ["## Ton", [{ kind: "heading", text: "## Ton" }]],
    ["#nom", [{ kind: "plain", text: "#nom" }]],
    ["", []],
    [
      "- Tu classes : bloquant, à corriger.",
      [
        { kind: "mark", text: "-" },
        { kind: "plain", text: " Tu classes : " },
        { kind: "alert", text: "bloquant" },
        { kind: "plain", text: ", à corriger." },
      ],
    ],
  ])("découpe « %s »", (line, spans) => {
    expect(soulLines(line)).toEqual([spans]);
  });
});
