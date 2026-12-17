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

  it("reste ouvert tant que le rail est affiché", () => {
    const picker = new SurfacePickerState();
    picker.toggle();
    picker.follow(true);
    expect(picker.open).toBe(true);
  });

  it("se ferme et vide la recherche quand le rail disparaît pour les réglages", () => {
    const picker = new SurfacePickerState();
    picker.toggle();
    picker.query = "mails";
    picker.follow(false);
    expect(picker.open).toBe(false);
    expect(picker.query).toBe("");
  });
});
