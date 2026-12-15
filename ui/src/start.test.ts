import { afterEach, describe, expect, it, vi } from "vitest";
import { ZoomPreference } from "./model/zoomPreference.svelte";
import { startInterface, zoomWaitMs } from "./start";

const target = {} as HTMLElement;
const storage = { getItem: () => "175", setItem: () => {} };

afterEach(() => {
  vi.useRealTimers();
});

describe("startInterface", () => {
  it("applies the kept zoom level before the interface is mounted", async () => {
    const steps: string[] = [];
    await startInterface(
      target,
      () => {
        steps.push("mounted");
      },
      async (level) => {
        steps.push(`zoom ${level}`);
        return true;
      },
      storage,
    );
    expect(steps).toEqual(["zoom 175", "mounted"]);
  });

  it("applies 100 percent before mounting when no level is kept", async () => {
    const steps: string[] = [];
    await startInterface(
      target,
      () => {
        steps.push("mounted");
      },
      async (level) => {
        steps.push(`zoom ${level}`);
        return true;
      },
      null,
    );
    expect(steps).toEqual(["zoom 100", "mounted"]);
  });

  it("hands the mounted interface the answer of a refused startup zoom", async () => {
    const mounted = vi.fn();
    await startInterface(target, mounted, async () => false, storage);
    expect(mounted).toHaveBeenCalledOnce();
    expect(await mounted.mock.calls[0]?.[1]).toBe(false);
  });

  it("hands the mounted interface the answer of an accepted startup zoom", async () => {
    const mounted = vi.fn();
    await startInterface(target, mounted, async () => true, storage);
    expect(await mounted.mock.calls[0]?.[1]).toBe(true);
  });

  it("reports a startup zoom refused after the wait on the mounted preference", async () => {
    vi.useFakeTimers();
    const mounted: { preference?: ZoomPreference } = {};
    const starting = startInterface(
      target,
      (_, zoomApplied) => {
        mounted.preference = new ZoomPreference(null, async () => true, zoomApplied);
      },
      () =>
        new Promise<boolean>((resolve) => {
          setTimeout(() => resolve(false), zoomWaitMs + 100);
        }),
      storage,
    );
    await vi.advanceTimersByTimeAsync(zoomWaitMs);
    await starting;
    expect(mounted.preference?.refused).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(mounted.preference?.refused).toBe(true);
  });

  it("does not mount before a zoom that resolves later has resolved", async () => {
    vi.useFakeTimers();
    let finishZoom: (applied: boolean) => void = () => {};
    const mounted = vi.fn();
    const starting = startInterface(
      target,
      mounted,
      () =>
        new Promise<boolean>((resolve) => {
          finishZoom = resolve;
        }),
      storage,
    );
    await vi.advanceTimersByTimeAsync(zoomWaitMs - 1);
    expect(mounted).not.toHaveBeenCalled();
    finishZoom(true);
    await starting;
    expect(mounted).toHaveBeenCalledOnce();
  });

  it("mounts once the wait is over when a zoom never resolves", async () => {
    vi.useFakeTimers();
    const mounted = vi.fn();
    const starting = startInterface(target, mounted, () => new Promise<boolean>(() => {}), storage);
    await vi.advanceTimersByTimeAsync(zoomWaitMs - 1);
    expect(mounted).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await starting;
    expect(mounted).toHaveBeenCalledOnce();
  });
});
