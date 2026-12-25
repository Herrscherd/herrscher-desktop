import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type BoxMeasure, boxFailures } from "./boxes.ts";
import type { BoxCheck } from "./viewport.ts";

const check: BoxCheck = {
  name: "Long",
  route: "/?fixture=ModeRevueAgeLong",
  ready: "review-footer",
  inside: [{ inner: "review-thread-resolve", outer: "review-thread-card" }],
  untruncated: ["review-thread-resolve"],
  oneLine: ["review-thread-resolve"],
};

const card = {
  rect: { left: 0, top: 0, right: 348, bottom: 100 },
  truncated: false,
  wrapped: false,
};

function button(left: number, right: number, truncated = false, wrapped = false): BoxMeasure {
  return { rect: { left, top: 10, right, bottom: 34 }, truncated, wrapped };
}

describe("boxFailures", () => {
  it("accepte un bouton entièrement dans la carte sans libellé tronqué", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
    ]);
    assert.deepEqual(boxFailures(check, measured), []);
  });

  it("signale un bouton qui sort de la carte", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(300, 380)],
    ]);
    assert.deepEqual(boxFailures(check, measured), [
      "review-thread-resolve sort de review-thread-card : à droite de 32 px",
    ]);
  });

  it("signale un bouton trop près du bord quand une marge est demandée", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 344)],
    ]);
    const spaced = {
      ...check,
      inside: [{ inner: "review-thread-resolve", outer: "review-thread-card", margin: 8 }],
    };
    assert.deepEqual(boxFailures(spaced, measured), [
      "review-thread-resolve à moins de 8 px du bord de review-thread-card : à droite de 4 px",
    ]);
  });

  it("signale un bouton qui s'arrête avant le bas quand il doit l'atteindre", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
    ]);
    const anchored = {
      ...check,
      inside: [
        { inner: "review-thread-resolve", outer: "review-thread-card", toBottom: true as const },
      ],
    };
    assert.deepEqual(boxFailures(anchored, measured), [
      "review-thread-resolve s'arrête 66 px avant le bas de review-thread-card",
    ]);
  });

  it("signale une boîte plus haute que sa limite, et une boîte limitée absente", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
    ]);
    const limited = (px: number) => ({
      ...check,
      maxHeight: [
        { fid: "review-thread-resolve", px },
        { fid: "absente", px },
      ],
    });
    assert.deepEqual(boxFailures(limited(24), measured), ["absente absent de la page"]);
    assert.deepEqual(boxFailures(limited(10), measured), [
      "review-thread-resolve fait 24 px de haut, au plus 10 attendus",
      "absente absent de la page",
    ]);
  });

  it("signale un libellé tronqué", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340, true)],
    ]);
    assert.deepEqual(boxFailures(check, measured), ["review-thread-resolve est tronqué"]);
  });

  it("signale un libellé sur plusieurs lignes", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340, false, true)],
    ]);
    assert.deepEqual(boxFailures(check, measured), ["review-thread-resolve passe à la ligne"]);
  });

  it("signale un élément absent de la page", () => {
    const measured = new Map<string, BoxMeasure>([["review-thread-card", card]]);
    assert.deepEqual(boxFailures(check, measured), [
      "review-thread-resolve ou review-thread-card absent de la page",
      "review-thread-resolve absent de la page",
    ]);
  });

  it("accepte deux éléments qui ne se chevauchent pas", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
      ["review-thread-pr", button(340, 360)],
    ]);
    assert.deepEqual(
      boxFailures({ ...check, apart: ["review-thread-resolve", "review-thread-pr"] }, measured),
      [],
    );
  });

  it("signale deux éléments qui se chevauchent, en pixels", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
      ["review-thread-pr", button(330, 360)],
    ]);
    assert.deepEqual(
      boxFailures({ ...check, apart: ["review-thread-resolve", "review-thread-pr"] }, measured),
      ["review-thread-resolve chevauche review-thread-pr de 10 px"],
    );
  });

  it("ne signale pas deux éléments seulement bord à bord", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-resolve", button(250, 340)],
      ["review-thread-pr", button(340, 360)],
    ]);
    assert.deepEqual(
      boxFailures(
        { ...check, inside: [], apart: ["review-thread-resolve", "review-thread-pr"] },
        measured,
      ),
      [],
    );
  });

  it("signale un élément sans rectangle dans la liste à séparer", () => {
    const measured = new Map<string, BoxMeasure>([
      ["review-thread-card", card],
      ["review-thread-resolve", button(250, 340)],
    ]);
    assert.deepEqual(
      boxFailures({ ...check, apart: ["review-thread-resolve", "review-thread-pr"] }, measured),
      ["review-thread-pr absent de la page"],
    );
  });
});
