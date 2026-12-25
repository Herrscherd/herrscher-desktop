import { describe, expect, it } from "vitest";
import { neutralIcon } from "./icons";
import type { RailEntry, Text } from "./registry";
import { pickerSections, SurfacePickerState } from "./surfacePicker.svelte";

describe("SurfacePickerState", () => {
  it("ouvre puis referme au second basculement", () => {
    const picker = new SurfacePickerState();
    picker.toggle();
    expect(picker.open).toBe(true);
    picker.toggle();
    expect(picker.open).toBe(false);
  });

  it("vide la recherche en se fermant", () => {
    const picker = new SurfacePickerState();
    picker.toggle();
    picker.query = "mails";
    picker.hide();
    expect(picker.open).toBe(false);
    expect(picker.query).toBe("");
  });

  it("se rouvre avec une recherche vide après une fermeture par bascule", () => {
    const picker = new SurfacePickerState();
    picker.toggle();
    picker.query = "mails";
    picker.toggle();
    picker.toggle();
    expect(picker.open).toBe(true);
    expect(picker.query).toBe("");
  });

  it("une écriture directe ne change pas l'ouverture", () => {
    const picker = new SurfacePickerState();
    Reflect.set(picker, "open", true);
    expect(picker.open).toBe(false);
  });
});

describe("pickerSections", () => {
  const plain = (text: string): Text => ({ kind: "demo", key: text });
  const label = (value: Text) => value.key;
  const entry = (id: string, fields: Partial<RailEntry> = {}): RailEntry => ({
    id,
    text: plain(id),
    description: plain(`à quoi sert ${id}`),
    icon: { kind: "native", name: neutralIcon },
    route: { source: "plugin", kind: id, view: id, params: {} },
    footer: false,
    hideable: true,
    hidden: false,
    needsDaemon: false,
    user: false,
    badge: null,
    ...fields,
  });
  const native: RailEntry["route"] = { source: "native", view: "sessions", params: {} };
  const rail = [
    entry("Sessions", { route: native }),
    entry("Mail"),
    entry("Sans phrase", { description: null }),
    entry("Images", { route: native, hidden: true, description: null }),
    entry("Linear", { hidden: true }),
  ];
  const idsOf = (query: string) => {
    const { inRail, available } = pickerSections(rail, query, label);
    return { inRail: inRail.map(({ id }) => id), available: available.map(({ id }) => id) };
  };

  it("montre les apps qui se présentent, et tout ce qui est masqué", () => {
    expect(idsOf("  ")).toEqual({ inRail: ["Mail"], available: ["Images", "Linear"] });
  });

  it("cherche dans tout le rail, sans tenir compte de la casse", () => {
    expect(idsOf("S")).toEqual({ inRail: ["Sessions", "Sans phrase"], available: ["Images"] });
    expect(idsOf(" mAiL ")).toEqual({ inRail: ["Mail"], available: [] });
  });
});
