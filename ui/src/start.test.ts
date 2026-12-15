import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("passes a refused startup zoom to the mounted interface and returns it", async () => {
    const mounted = vi.fn();
    const refused = await startInterface(target, mounted, async () => false, storage);
    expect(refused).toBe(true);
    expect(mounted).toHaveBeenCalledWith(target, true);
  });

  it("passes an accepted startup zoom as not refused", async () => {
    const mounted = vi.fn();
    const refused = await startInterface(target, mounted, async () => true, storage);
    expect(refused).toBe(false);
    expect(mounted).toHaveBeenCalledWith(target, false);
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
