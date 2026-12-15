import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseViewport, viewportOf } from "./viewport.ts";

const defaultViewport = { width: 1440, height: 900 };

describe("viewportOf", () => {
  it("prend la fenêtre propre à l'écran quand elle est déclarée", () => {
    assert.deepEqual(viewportOf({ viewport: { width: 360, height: 900 } }, defaultViewport), {
      width: 360,
      height: 900,
    });
  });

  it("retombe sur la fenêtre par défaut sans fenêtre propre", () => {
    assert.deepEqual(viewportOf({}, defaultViewport), defaultViewport);
  });
});

describe("parseViewport", () => {
  it("accepte une fenêtre à largeur et hauteur entières positives", () => {
    assert.deepEqual(parseViewport({ width: 360, height: 900 }, "écran Test"), {
      width: 360,
      height: 900,
    });
  });

  it("refuse une fenêtre invalide en nommant l'écran", () => {
    const invalid: unknown[] = [
      null,
      [360, 900],
      "360x900",
      { width: 0, height: 900 },
      { width: -360, height: 900 },
      { width: 360.5, height: 900 },
      { width: "360", height: 900 },
      { width: Number.NaN, height: 900 },
      { width: 360 },
      { width: 360, height: 900, depth: 1 },
    ];
    for (const value of invalid) {
      assert.throws(() => parseViewport(value, "écran ReglagesProvidersEtroit"), {
        message: /^écran ReglagesProvidersEtroit : /,
      });
    }
  });
});
