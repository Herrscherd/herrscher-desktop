import { describe, expect, it } from "vitest";
import { ZoomPreference } from "./zoomPreference.svelte";

const memory = (initial: string | null) => {
  const values = new Map<string, string>(initial === null ? [] : [["herrscher.zoom", initial]]);
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    },
  };
};

describe("zoom preference", () => {
  it("starts at the level kept on this machine", () => {
    const { storage } = memory("150");
    expect(new ZoomPreference(storage, async () => {}).level).toBe(150);
  });

  it("starts at 100 percent when nothing is kept", () => {
    const { storage } = memory(null);
    expect(new ZoomPreference(storage, async () => {}).level).toBe(100);
  });

  it("keeps and applies the new level after a step", async () => {
    const { storage, values } = memory("100");
    const applied: number[] = [];
    const zoom = new ZoomPreference(storage, async (level) => {
      applied.push(level);
    });
    await zoom.change("in");
    expect(zoom.level).toBe(110);
    expect(values.get("herrscher.zoom")).toBe("110");
    expect(applied).toEqual([110]);
  });

  it("keeps 200 percent at the top when zooming in again", async () => {
    const { storage } = memory("200");
    const zoom = new ZoomPreference(storage, async () => {});
    await zoom.change("in");
    expect(zoom.level).toBe(200);
  });
});
