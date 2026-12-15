import { describe, expect, it } from "vitest";
import {
  defaultZoom,
  isZoomLevel,
  readZoomLevel,
  writeZoomLevel,
  zoomAfter,
  zoomLevels,
} from "./zoom";

const storageHolding = (value: string | null) => {
  const written: string[] = [];
  return {
    written,
    storage: {
      getItem: () => value,
      setItem: (_key: string, text: string) => {
        written.push(text);
      },
    },
  };
};

const failingStorage = {
  getItem: (): string | null => {
    throw new Error("denied");
  },
  setItem: (): void => {
    throw new Error("denied");
  },
};

describe("zoom steps", () => {
  it("offers the steps of the interface zoom, from 50 to 200 percent", () => {
    expect(zoomLevels).toEqual([50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200]);
    expect(defaultZoom).toBe(100);
  });

  it("accepts only the offered steps", () => {
    expect(isZoomLevel(125)).toBe(true);
    expect(isZoomLevel(133)).toBe(false);
    expect(isZoomLevel("100")).toBe(false);
  });

  it("moves one step up or down and stops at both ends", () => {
    expect(zoomAfter(100, "in")).toBe(110);
    expect(zoomAfter(100, "out")).toBe(90);
    expect(zoomAfter(200, "in")).toBe(200);
    expect(zoomAfter(50, "out")).toBe(50);
  });

  it("returns to 100 percent on reset", () => {
    expect(zoomAfter(175, "reset")).toBe(100);
  });
});

describe("local zoom level", () => {
  it("reads the stored level back as it was saved", () => {
    expect(readZoomLevel(storageHolding("150").storage)).toBe(150);
  });

  it("reads 100 percent when nothing or an unoffered value is stored", () => {
    expect(readZoomLevel(storageHolding(null).storage)).toBe(100);
    expect(readZoomLevel(storageHolding("133").storage)).toBe(100);
    expect(readZoomLevel(storageHolding("").storage)).toBe(100);
  });

  it("reads 100 percent when the storage cannot be read or is missing", () => {
    expect(readZoomLevel(failingStorage)).toBe(100);
    expect(readZoomLevel(null)).toBe(100);
  });

  it("writes the level and survives a storage that refuses the write", () => {
    const { storage, written } = storageHolding(null);
    writeZoomLevel(storage, 125);
    expect(written).toEqual(["125"]);
    expect(() => writeZoomLevel(failingStorage, 125)).not.toThrow();
  });
});
