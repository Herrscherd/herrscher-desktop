import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareScreen,
  compareSnapshots,
  describeDivergence,
  failsGate,
  normalizeStyle,
  type Snapshot,
} from "./diff.ts";

const base: Snapshot = {
  box: { x: 10, y: 20, width: 300, height: 40 },
  styles: { "font-size": "12.5px", color: "rgb(245, 245, 245)", "row-gap": "8px" },
};

const withBox = (box: Partial<Snapshot["box"]>): Snapshot => ({
  ...base,
  box: { ...base.box, ...box },
});
const withStyle = (styles: Record<string, string>): Snapshot => ({
  ...base,
  styles: { ...base.styles, ...styles },
});

describe("boîtes", () => {
  it("accepte un écart de 0,5 px", () => {
    assert.deepEqual(compareSnapshots("a", base, withBox({ x: 10.5, width: 299.5 })), []);
  });

  it("refuse un écart au-delà de 0,5 px", () => {
    const divergences = compareSnapshots("a", base, withBox({ height: 41 }));
    assert.deepEqual(divergences, [
      { kind: "box", fid: "a", field: "height", maquette: 40, app: 41, delta: 1 },
    ]);
  });
});

describe("styles", () => {
  it("compare strictement une propriété", () => {
    const divergences = compareSnapshots("a", base, withStyle({ "font-size": "13px" }));
    assert.deepEqual(divergences, [
      { kind: "style", fid: "a", property: "font-size", maquette: "12.5px", app: "13px" },
    ]);
  });

  it("considère équivalentes deux couleurs identiques après normalisation", () => {
    assert.equal(normalizeStyle("rgb(245, 245, 245)"), normalizeStyle("rgba(245,245,245,1)"));
    assert.equal(normalizeStyle("rgba(0, 0, 0, 0.5000)"), "rgba(0,0,0,0.5)");
    assert.notEqual(normalizeStyle("rgb(245, 245, 245)"), normalizeStyle("rgb(246, 245, 245)"));
  });

  it("ne normalise que les couleurs, pas les autres valeurs", () => {
    assert.equal(normalizeStyle("  12px   solid  "), "12px solid");
  });

  it("ignore les propriétés absentes des deux côtés", () => {
    assert.deepEqual(compareSnapshots("a", base, base), []);
  });
});

describe("appariement", () => {
  it("signale un bloc absent d'un côté", () => {
    const divergences = compareScreen([{ fid: "nav", snapshot: base }], []);
    assert.deepEqual(divergences, [{ kind: "missing", fid: "nav", side: "app" }]);
  });

  it("signale un bloc présent seulement côté app", () => {
    const divergences = compareScreen([], [{ fid: "nav", snapshot: base }]);
    assert.deepEqual(divergences, [{ kind: "missing", fid: "nav", side: "maquette" }]);
  });

  it("signale un data-fid dupliqué et apparie la première occurrence", () => {
    const first = withBox({ width: 100 });
    const divergences = compareScreen(
      [{ fid: "accounts", snapshot: base }],
      [
        { fid: "accounts", snapshot: base },
        { fid: "accounts", snapshot: first },
      ],
    );
    assert.deepEqual(divergences, [{ kind: "duplicate", fid: "accounts", side: "app", count: 2 }]);
  });

  it("décrit chaque écart en français", () => {
    const text = describeDivergence({
      kind: "box",
      fid: "header",
      field: "y",
      maquette: 28,
      app: 30,
      delta: 2,
    });
    assert.equal(text, "header: y maquette 28 / app 30 (écart 2.00 px)");
  });
});

describe("porte de la CI", () => {
  const clean = { error: null, divergences: [] };
  const drift = {
    error: null,
    divergences: [{ kind: "missing" as const, fid: "nav", side: "app" as const }],
  };

  it("fait échouer un écran conforme qui diverge", () => {
    assert.equal(failsGate("conforme", drift), true);
  });

  it("fait échouer un écran conforme qui n'a pas pu être mesuré", () => {
    assert.equal(failsGate("conforme", { error: "timeout", divergences: [] }), true);
  });

  it("laisse passer un écran conforme sans écart", () => {
    assert.equal(failsGate("conforme", clean), false);
  });

  it("ne fait jamais échouer un écran en cours", () => {
    assert.equal(failsGate("en-cours", drift), false);
    assert.equal(failsGate("en-cours", { error: "timeout", divergences: [] }), false);
  });
});
