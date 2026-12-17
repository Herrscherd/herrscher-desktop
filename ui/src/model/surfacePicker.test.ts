import { describe, expect, it } from "vitest";
import { SurfacePickerState } from "./surfacePicker.svelte";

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

  it("ne s'ouvre et ne se ferme que par la bascule ou hide()", () => {
    const picker = new SurfacePickerState();
    expect(() => {
      (picker as { open: boolean }).open = true;
    }).toThrow();
    expect(picker.open).toBe(false);
  });
});
