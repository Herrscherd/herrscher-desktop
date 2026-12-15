import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { loadConfig, parseViewport, viewportOf } from "./viewport.ts";

const defaultViewport = { width: 1440, height: 900 };

const validConfig = {
  viewport: defaultViewport,
  screens: [
    {
      name: "Principal",
      maquette: "a.dc.html",
      route: "/?fixture=A",
      ready: "a",
      status: "en-cours",
      maxPixelsDiffering: 0,
    },
    {
      name: "Etroit",
      maquette: "a.dc.html",
      route: "/?fixture=A",
      ready: "a",
      viewport: { width: 360, height: 900 },
      status: "en-cours",
      maxPixelsDiffering: 0,
    },
  ],
};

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

describe("loadConfig", () => {
  it("charge la fenêtre par défaut et la fenêtre propre de chaque écran", () => {
    const config = loadConfig(JSON.stringify(validConfig));
    assert.deepEqual(config.viewport, defaultViewport);
    assert.equal(config.screens.length, 2);
    const principal = config.screens.find((screen) => screen.name === "Principal");
    const etroit = config.screens.find((screen) => screen.name === "Etroit");
    assert.ok(principal);
    assert.ok(etroit);
    assert.equal(viewportOf(principal, config.viewport).width, 1440);
    assert.equal(viewportOf(etroit, config.viewport).width, 360);
  });

  it("refuse une fenêtre par défaut null au lieu de retomber en silence", () => {
    const text = JSON.stringify({ ...validConfig, viewport: null });
    assert.throws(() => loadConfig(text), {
      message: /^viewport par défaut : /,
    });
  });

  it("refuse une fenêtre propre null en nommant l'écran", () => {
    const screens = [{ ...validConfig.screens[1], viewport: null }];
    assert.throws(() => loadConfig(JSON.stringify({ ...validConfig, screens })), {
      message: /^écran Etroit : /,
    });
  });

  it("refuse une fenêtre propre invalide en nommant l'écran", () => {
    const screens = [{ ...validConfig.screens[1], viewport: { width: 0, height: 900 } }];
    assert.throws(() => loadConfig(JSON.stringify({ ...validConfig, screens })), {
      message: /^écran Etroit : /,
    });
  });

  it("refuse une liste d'écrans absente", () => {
    assert.throws(() => loadConfig(JSON.stringify({ viewport: defaultViewport })), {
      message: "screens.json : screens doit être une liste",
    });
  });

  it("refuse une racine qui n'est pas un objet", () => {
    for (const text of ["null", "[]", "42"]) {
      assert.throws(() => loadConfig(text), {
        message: "screens.json : la racine doit être un objet",
      });
    }
  });

  it("refuse un écran qui n'est pas un objet en nommant son indice", () => {
    const text = JSON.stringify({ viewport: defaultViewport, screens: [null] });
    assert.throws(() => loadConfig(text), {
      message: "screens.json : l'écran à l'indice 0 doit être un objet",
    });
  });

  it("charge le screens.json réel du banc", () => {
    const text = readFileSync(new URL("./screens.json", import.meta.url), "utf8");
    const config = loadConfig(text);
    const narrow = config.screens.find((screen) => screen.name === "ReglagesProvidersEtroit");
    assert.deepEqual(narrow?.viewport, { width: 360, height: 900 });
  });
});
