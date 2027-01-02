import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import {
  domainAddCall,
  domainRemoveCall,
  parseSurfaceSettings,
  patternRefusal,
  surfaceSetCall,
} from "./surfaceSettings";

const complete = JSON.stringify({
  browser: {
    engine: "chromium",
    engines: [{ id: "chromium", name: "Chromium intégré, profil isolé" }],
    drive: "ask",
    domains: ["localhost", "*.herrscher.dev"],
    captures: true,
  },
  terminal: {
    shell: "zsh",
    shells: ["zsh", "bash"],
    agenttabs: true,
    longcommand: { backgroundafterseconds: 120 },
  },
});

describe("parseSurfaceSettings", () => {
  it("lit chaque champ présent", () => {
    const settings = parseSurfaceSettings(complete);
    expect(settings?.browser).toEqual({
      engine: "chromium",
      engines: [{ id: "chromium", name: "Chromium intégré, profil isolé" }],
      drive: "ask",
      domains: ["localhost", "*.herrscher.dev"],
      captures: true,
    });
    expect(settings?.terminal).toEqual({
      shell: "zsh",
      shells: ["zsh", "bash"],
      agentTabs: true,
      backgroundAfterSeconds: 120,
    });
  });

  it("laisse à vide un champ absent au lieu de le supposer faux", () => {
    const settings = parseSurfaceSettings("{}");
    expect(settings?.browser).toEqual({
      engine: null,
      engines: [],
      drive: null,
      domains: [],
      captures: null,
    });
    expect(settings?.terminal).toEqual({
      shell: null,
      shells: [],
      agentTabs: null,
      backgroundAfterSeconds: null,
    });
  });

  it("garde zéro seconde, qui veut dire jamais", () => {
    const settings = parseSurfaceSettings(
      JSON.stringify({ terminal: { longcommand: { backgroundafterseconds: 0 } } }),
    );
    expect(settings?.terminal.backgroundAfterSeconds).toBe(0);
  });

  it("refuse une réponse qui n'est pas un objet", () => {
    expect(parseSurfaceSettings("[]")).toBeNull();
    expect(parseSurfaceSettings("pas du json")).toBeNull();
  });

  it("ignore un mode de pilotage inconnu", () => {
    const settings = parseSurfaceSettings(JSON.stringify({ browser: { drive: "peut-être" } }));
    expect(settings?.browser.drive).toBeNull();
  });
});

describe("surfaceSetCall", () => {
  it.each([
    [{ field: "engine", value: "chromium" } as const, ["surface", "set", "--engine=chromium"]],
    [{ field: "drive", value: "never" } as const, ["surface", "set", "--drive=never"]],
    [{ field: "captures", value: false } as const, ["surface", "set", "--captures=false"]],
    [{ field: "shell", value: "bash" } as const, ["surface", "set", "--shell=bash"]],
    [{ field: "agentTabs", value: true } as const, ["surface", "set", "--agent-tabs=true"]],
    [{ field: "backgroundAfter", value: 0 } as const, ["surface", "set", "--background-after=0"]],
  ])("écrit un seul champ par commande : %o", (change, argv) => {
    expect(argvOfCall(surfaceSetCall(change))).toEqual(argv);
  });
});

describe("domaines", () => {
  it("ajoute et retire un motif par son nom", () => {
    expect(argvOfCall(domainAddCall("*.exemple.fr"))).toEqual([
      "surface",
      "domain",
      "add",
      "--pattern=*.exemple.fr",
    ]);
    expect(argvOfCall(domainRemoveCall("localhost"))).toEqual([
      "surface",
      "domain",
      "remove",
      "--pattern=localhost",
    ]);
  });

  it("refuse un motif vide, ou déjà présent, à la saisie", () => {
    expect(patternRefusal("   ", ["localhost"])).toBe("empty");
    expect(patternRefusal(" localhost ", ["localhost"])).toBe("known");
    expect(patternRefusal("exemple.fr", ["localhost"])).toBeNull();
  });
});
