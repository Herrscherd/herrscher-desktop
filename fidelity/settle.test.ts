import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { settledAt } from "./settle.ts";

describe("settledAt", () => {
  it("n'accepte pas une mise en page qui change encore à la dernière image", () => {
    assert.equal(settledAt(["a", "b", "b", "c"], 3), undefined);
  });

  it("accepte après le nombre d'images identiques consécutives demandé", () => {
    assert.equal(settledAt(["a", "b", "b", "b", "b"], 4), 4);
  });

  it("ne compte pas une image identique séparée par un changement", () => {
    assert.equal(settledAt(["a", "a", "b", "a", "a"], 3), undefined);
  });

  it("exige deux captures identiques au minimum", () => {
    assert.equal(settledAt(["a", "a"], 2), 1);
    assert.equal(settledAt(["a", "b"], 2), undefined);
  });
});
