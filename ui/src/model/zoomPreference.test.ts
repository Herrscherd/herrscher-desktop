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

const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("zoom preference", () => {
  it("starts at the level kept on this machine", () => {
    const { storage } = memory("150");
    expect(new ZoomPreference(storage, async () => true).level).toBe(150);
  });

  it("starts at 100 percent when nothing is kept", () => {
    const { storage } = memory(null);
    expect(new ZoomPreference(storage, async () => true).level).toBe(100);
  });

  it("keeps and applies the new level after a step", async () => {
    const { storage, values } = memory("100");
    const applied: number[] = [];
    const zoom = new ZoomPreference(storage, async (level) => {
      applied.push(level);
      return true;
    });
    await zoom.change("in");
    expect(zoom.level).toBe(110);
    expect(values.get("herrscher.zoom")).toBe("110");
    expect(applied).toEqual([110]);
  });

  it("keeps the new level and reports it when the window refuses the zoom", async () => {
    const { storage, values } = memory("100");
    const outcomes = [false, true];
    const zoom = new ZoomPreference(storage, async () => outcomes.shift() ?? true);
    await zoom.change("in");
    expect(zoom.level).toBe(110);
    expect(values.get("herrscher.zoom")).toBe("110");
    expect(zoom.refused).toBe(true);
    await zoom.change("in");
    expect(zoom.refused).toBe(false);
  });

  it("reports a zoom the window refused at startup", async () => {
    const { storage } = memory("100");
    const zoom = new ZoomPreference(storage, async () => true, Promise.resolve(false));
    await settled();
    expect(zoom.refused).toBe(true);
  });

  it("keeps a step made before a late startup answer from being overruled by it", async () => {
    const { storage } = memory("100");
    let answerStartup: (applied: boolean) => void = () => {};
    const startup = new Promise<boolean>((resolve) => {
      answerStartup = resolve;
    });
    const zoom = new ZoomPreference(storage, async () => true, startup);
    await zoom.change("in");
    answerStartup(false);
    await settled();
    expect(zoom.refused).toBe(false);
  });

  it("keeps a refused step from being cleared by a late accepted startup answer", async () => {
    const { storage } = memory("100");
    let answerStartup: (applied: boolean) => void = () => {};
    const startup = new Promise<boolean>((resolve) => {
      answerStartup = resolve;
    });
    const zoom = new ZoomPreference(storage, async () => false, startup);
    await zoom.change("in");
    answerStartup(true);
    await settled();
    expect(zoom.refused).toBe(true);
  });

  it("writes only its own level to the storage it shares with other preferences", async () => {
    const { storage, values } = memory("100");
    values.set("herrscher.other", "kept");
    const zoom = new ZoomPreference(storage, async () => true);
    await zoom.change("in");
    expect([...values.entries()].sort()).toEqual([
      ["herrscher.other", "kept"],
      ["herrscher.zoom", "110"],
    ]);
  });

  it("keeps 200 percent at the top when zooming in again", async () => {
    const { storage } = memory("200");
    const zoom = new ZoomPreference(storage, async () => true);
    await zoom.change("in");
    expect(zoom.level).toBe(200);
  });
});
