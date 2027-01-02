import { describe, expect, it } from "vitest";
import { argvOfCall } from "../verbs/call";
import {
  backgroundChoices,
  deviceAddCall,
  domainAddCall,
  domainRemoveCall,
  engineChoices,
  parseSurfaceDevices,
  parseSurfaceSettings,
  patternRefusal,
  shellChoices,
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

describe("appareils", () => {
  it("lit chaque appareil valide et écarte ceux sans identifiant ou sans état connu", () => {
    const devices = parseSurfaceDevices(
      JSON.stringify([
        {
          id: "pixel9",
          name: "Pixel 9",
          kind: "phone",
          state: "paired",
          transport: "adb",
          capabilities: ["captures", "input"],
        },
        {
          id: "android-emulator",
          name: "Émulateur Android",
          kind: "emulator",
          state: "available",
          host: "build1",
        },
        { id: "sans-etat", name: "Sans état", kind: "phone", state: "unknown" },
        { name: "Sans identifiant", kind: "phone", state: "paired" },
      ]),
    );
    expect(devices).toEqual([
      {
        id: "pixel9",
        name: "Pixel 9",
        kind: "phone",
        state: "paired",
        transport: "adb",
        host: null,
        capabilities: ["captures", "input"],
      },
      {
        id: "android-emulator",
        name: "Émulateur Android",
        kind: "emulator",
        state: "available",
        transport: null,
        host: "build1",
        capabilities: [],
      },
    ]);
  });

  it("refuse une réponse qui n'est pas une liste", () => {
    expect(parseSurfaceDevices('{"devices":[]}')).toBeNull();
    expect(parseSurfaceDevices("pas du json")).toBeNull();
  });

  it("ajoute un appareil par son identifiant", () => {
    expect(argvOfCall(deviceAddCall("android-emulator"))).toEqual([
      "surface",
      "device",
      "add",
      "--id=android-emulator",
    ]);
  });
});

describe("choix conservés quand le démon ne les liste pas", () => {
  it("garde le moteur courant même absent de la liste", () => {
    const browser = {
      engine: "firefox",
      engines: [{ id: "chromium", name: "Chromium" }],
      drive: null,
      domains: [],
      captures: null,
    };
    expect(engineChoices(browser).map((engine) => engine.id)).toEqual(["chromium", "firefox"]);
    expect(engineChoices({ ...browser, engine: "chromium" })).toEqual(browser.engines);
  });

  it("garde le shell courant même absent de la liste", () => {
    const terminal = {
      shell: "fish",
      shells: ["zsh", "bash"],
      agentTabs: null,
      backgroundAfterSeconds: null,
    };
    expect(shellChoices(terminal)).toEqual(["zsh", "bash", "fish"]);
    expect(shellChoices({ ...terminal, shell: null })).toEqual(["zsh", "bash"]);
  });

  it("insère une commande longue de 90 secondes entre les choix usuels", () => {
    expect(backgroundChoices(90)).toEqual([0, 60, 90, 120, 300, 600]);
    expect(backgroundChoices(120)).toEqual([0, 60, 120, 300, 600]);
    expect(backgroundChoices(null)).toEqual([0, 60, 120, 300, 600]);
  });
});
