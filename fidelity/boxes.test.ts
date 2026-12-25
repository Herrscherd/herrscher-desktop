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
});
