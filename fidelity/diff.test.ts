import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareScreen,
  compareSnapshots,
  describeDivergence,
  failsGate,
  measuredStatus,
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

  it("compare la propriété display", () => {
    const maquette: Snapshot = { box: base.box, styles: { display: "block" } };
    const app: Snapshot = { box: base.box, styles: { display: "flex" } };
    assert.deepEqual(compareSnapshots("a", maquette, app), [
      { kind: "style", fid: "a", property: "display", maquette: "block", app: "flex" },
    ]);
  });

  it("ignore une propriété absente des deux côtés et compare les autres", () => {
    const maquette: Snapshot = { box: base.box, styles: { "font-size": "12px" } };
    const app: Snapshot = { box: base.box, styles: { "font-size": "13px" } };
    assert.deepEqual(compareSnapshots("a", maquette, app), [
      { kind: "style", fid: "a", property: "font-size", maquette: "12px", app: "13px" },
    ]);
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

  it("signale un bloc de largeur nulle, des deux côtés", () => {
    const collapsed = withBox({ width: 0 });
    assert.deepEqual(
      compareScreen([{ fid: "nav", snapshot: collapsed }], [{ fid: "nav", snapshot: collapsed }]),
      [
        { kind: "empty", fid: "nav", side: "maquette" },
        { kind: "empty", fid: "nav", side: "app" },
      ],
    );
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
  const conforme = { status: "conforme", maxPixelsDiffering: 5 } as const;
  const enCours = { status: "en-cours", maxPixelsDiffering: 5 } as const;
  const clean = { error: null, divergences: [], pixelsDiffering: 0 };
  const drift = {
    error: null,
    divergences: [{ kind: "missing" as const, fid: "nav", side: "app" as const }],
    pixelsDiffering: 0,
  };
  const unmeasured = { error: "timeout", divergences: [], pixelsDiffering: null };

  it("fait échouer un écran conforme qui diverge", () => {
    assert.equal(failsGate(conforme, drift), true);
  });

  it("fait échouer un écran conforme dont les pixels divergent au-delà de son seuil", () => {
    assert.equal(failsGate(conforme, { ...clean, pixelsDiffering: 6 }), true);
  });

  it("laisse passer un écran conforme dont les pixels divergent sous son seuil", () => {
    assert.equal(failsGate(conforme, { ...clean, pixelsDiffering: 5 }), false);
  });

  it("fait échouer un écran qui n'a pas pu être mesuré, quel que soit son statut", () => {
    assert.equal(failsGate(conforme, unmeasured), true);
    assert.equal(failsGate(enCours, unmeasured), true);
  });

  it("laisse passer un écran conforme sans écart", () => {
    assert.equal(failsGate(conforme, clean), false);
  });

  it("fait échouer un écran en cours dont un data-fid est dupliqué", () => {
    const duplicate = {
      error: null,
      divergences: [
        { kind: "duplicate" as const, fid: "accounts", side: "app" as const, count: 2 },
      ],
      pixelsDiffering: 0,
    };
    assert.equal(failsGate(enCours, duplicate), true);
    assert.equal(failsGate(conforme, duplicate), true);
  });

  it("ne fait jamais échouer un écran en cours pour un écart de rendu", () => {
    assert.equal(failsGate(enCours, drift), false);
    assert.equal(failsGate(enCours, { ...clean, pixelsDiffering: 9999 }), false);
  });

  it("mesure le statut à partir du résultat, jamais à partir de la cible", () => {
    assert.equal(measuredStatus(0, { ...clean, error: "boom" }), "erreur");
    assert.equal(measuredStatus(0, clean), "conforme");
    assert.equal(measuredStatus(0, drift), "en-cours");
    assert.equal(measuredStatus(0, { ...clean, pixelsDiffering: null }), "en-cours");
  });
});
