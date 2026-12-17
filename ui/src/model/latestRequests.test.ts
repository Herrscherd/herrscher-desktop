import { describe, expect, it } from "vitest";
import { applyLatest, applyLatestOnScreen, latestRequests } from "./latestRequests";

function controlledLoad() {
  let resolve: (value: string) => void = () => {};
  const promise = new Promise<string>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("latestRequests", () => {
  it("keeps only the most recent request current", () => {
    const start = latestRequests();
    const first = start();
    expect(first()).toBe(true);
    const second = start();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  it("does not let an older request claim the result once a newer one exists", () => {
    const start = latestRequests();
    const older = start();
    const newer = start();
    expect(older()).toBe(false);
    expect(newer()).toBe(true);
  });

  it("gives each tracker its own generations", () => {
    const startFirst = latestRequests();
    const startSecond = latestRequests();
    const request = startFirst();
    startSecond();
    expect(request()).toBe(true);
  });

  it("applies only the most recent load when an older one resolves last", async () => {
    const start = latestRequests();
    const olderLoad = controlledLoad();
    const newerLoad = controlledLoad();
    const applied: string[] = [];
    const apply = (value: string) => {
      applied.push(value);
    };
    const older = applyLatest(start, () => olderLoad.promise, apply);
    const newer = applyLatest(start, () => newerLoad.promise, apply);
    newerLoad.resolve("newer");
    await newer;
    olderLoad.resolve("older");
    await older;
    expect(applied).toEqual(["newer"]);
  });

  it("applies a load that is still the most recent", async () => {
    const start = latestRequests();
    const applied: string[] = [];
    await applyLatest(
      start,
      async () => "only",
      (value) => {
        applied.push(value);
      },
    );
    expect(applied).toEqual(["only"]);
  });
  it("applyLatestOnScreen drops an older reading that resolves after a newer one", async () => {
    const start = latestRequests();
    const olderLoad = controlledLoad();
    const newerLoad = controlledLoad();
    const applied: string[] = [];
    const apply = (value: string) => {
      applied.push(value);
    };
    const older = applyLatestOnScreen(
      start,
      "alpha",
      () => "alpha",
      () => olderLoad.promise,
      apply,
    );
    const newer = applyLatestOnScreen(
      start,
      "alpha",
      () => "alpha",
      () => newerLoad.promise,
      apply,
    );
    newerLoad.resolve("newer");
    await newer;
    olderLoad.resolve("older");
    await older;
    expect(applied).toEqual(["newer"]);
  });

  it("applyLatestOnScreen does not apply a reading whose session left the screen", async () => {
    const start = latestRequests();
    const applied: string[] = [];
    let onScreen = "alpha";
    await applyLatestOnScreen(
      start,
      "alpha",
      () => onScreen,
      async () => {
        onScreen = "beta";
        return "stale";
      },
      (value) => {
        applied.push(value);
      },
    );
    expect(applied).toEqual([]);
  });

  it("applyLatestOnScreen applies the latest reading while its session is on screen", async () => {
    const start = latestRequests();
    const applied: string[] = [];
    await applyLatestOnScreen(
      start,
      "alpha",
      () => "alpha",
      async () => "fresh",
      (value) => {
        applied.push(value);
      },
    );
    expect(applied).toEqual(["fresh"]);
  });
});
