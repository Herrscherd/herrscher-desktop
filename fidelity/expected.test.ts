import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Divergence } from "./diff.ts";
import { driftOf, parseExpected, serializeExpected } from "./expected.ts";

const widthDrift: Divergence = {
  kind: "box",
  fid: "fleet-sort-activity",
  field: "width",
  maquette: 96,
  app: 98,
  delta: 2,
};

const lineHeightDrift: Divergence = {
  kind: "style",
  fid: "fleet-sort-kind",
  property: "line-height",
  maquette: "17.4px",
  app: "12px",
};

describe("driftOf", () => {
  it("reports no drift when the measured set equals the frozen set, whatever the order", () => {
    const drift = driftOf([widthDrift, lineHeightDrift], [lineHeightDrift, widthDrift]);
    assert.deepEqual(drift, { unexpected: [], resolved: [] });
  });

  it("reports a divergence that is measured but not frozen as unexpected", () => {
    const added: Divergence = { kind: "missing", fid: "fleet-sessions-title", side: "app" };
    const drift = driftOf([widthDrift], [widthDrift, added]);
    assert.deepEqual(drift, { unexpected: [added], resolved: [] });
  });

  it("reports a frozen divergence that is no longer measured as resolved", () => {
    const drift = driftOf([widthDrift, lineHeightDrift], [widthDrift]);
    assert.deepEqual(drift, { unexpected: [], resolved: [lineHeightDrift] });
  });
});

describe("expected.json", () => {
  it("round-trips through serialize and parse with a stable order", () => {
    const text = serializeExpected({ Flotte: [lineHeightDrift, widthDrift], Vide: [] });
    assert.equal(serializeExpected(parseExpected(text)), text);
    assert.deepEqual(Object.keys(parseExpected(text)), ["Flotte", "Vide"]);
  });

  it("rejects a root that is not an object of lists", () => {
    assert.throws(() => parseExpected("[]"), /racine/);
    assert.throws(() => parseExpected('{"Flotte": {}}'), /Flotte/);
  });
});
