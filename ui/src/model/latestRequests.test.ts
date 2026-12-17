import { describe, expect, it } from "vitest";
import { applyLatest, applyLatestOnScreen, latestReads, latestRequests } from "./latestRequests";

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

describe("latestReads", () => {
  it("stops waiting on a read that never settles once the abandon bound has passed", () => {
    let clock = 0;
    const reads = latestReads(() => clock);
    void reads.apply(
      () => new Promise<string>(() => {}),
      () => {},
    );
    let ran = 0;
    clock = 89_999;
    reads.whenIdle(() => {
      ran += 1;
    });
    expect(ran).toBe(0);
    clock = 90_000;
    reads.whenIdle(() => {
      ran += 1;
    });
    expect(ran).toBe(1);
  });

  it("keeps only the read in flight while the daemon stays silent", () => {
    let clock = 0;
    const reads = latestReads(() => clock);
    let started = 0;
    const tick = () => {
      reads.whenIdle(() => {
        started += 1;
        void reads.apply(
          () => new Promise<string>(() => {}),
          () => {},
        );
      });
    };
    tick();
    for (let elapsed = 30_000; elapsed <= 600_000; elapsed += 30_000) {
      clock = elapsed;
      tick();
    }
    expect(started).toBeGreaterThanOrEqual(6);
    expect(reads.trackedReads()).toBe(1);
  });

  it("drops an abandoned read that answers after a newer one", async () => {
    let clock = 0;
    const reads = latestReads(() => clock);
    const abandoned = controlledLoad();
    const fresh = controlledLoad();
    const applied: string[] = [];
    const late = reads.apply(
      () => abandoned.promise,
      (value) => {
        applied.push(value);
      },
    );
    clock = 90_000;
    let current: Promise<void> = Promise.resolve();
    reads.whenIdle(() => {
      current = reads.apply(
        () => fresh.promise,
        (value) => {
          applied.push(value);
        },
      );
    });
    fresh.resolve("new");
    await current;
    abandoned.resolve("old");
    await late;
    expect(applied).toEqual(["new"]);
  });

  it("keeps a 35 s read ahead of the 30 s tick", async () => {
    let clock = 0;
    const reads = latestReads(() => clock);
    const slow = controlledLoad();
    const applied: string[] = [];
    const selection = reads.apply(
      () => slow.promise,
      (value) => {
        applied.push(value);
      },
    );
    clock = 30_000;
    let ticks = 0;
    reads.whenIdle(() => {
      ticks += 1;
    });
    expect(ticks).toBe(0);
    clock = 35_000;
    slow.resolve("slow");
    await selection;
    expect(applied).toEqual(["slow"]);
  });

  it("applies a read that outlasts the refresh interval", async () => {
    const reads = latestReads();
    const slow = controlledLoad();
    const applied: string[] = [];
    const selection = reads.apply(
      () => slow.promise,
      (value) => {
        applied.push(value);
      },
    );
    reads.whenIdle(() => {
      void reads.apply(
        async () => "tick",
        (value) => {
          applied.push(value);
        },
      );
    });
    slow.resolve("slow");
    await selection;
    expect(applied).toEqual(["slow"]);
  });

  it("releases the refresh when a read rejects", async () => {
    const reads = latestReads();
    await reads
      .apply(
        () => Promise.reject(new Error("x")),
        () => {},
      )
      .catch(() => {});
    let ran = 0;
    reads.whenIdle(() => {
      ran += 1;
    });
    expect(ran).toBe(1);
  });

  it("runs the refresh once no read is in flight", async () => {
    const reads = latestReads();
    await reads.apply(
      async () => "done",
      () => {},
    );
    let ran = 0;
    reads.whenIdle(() => {
      ran += 1;
    });
    expect(ran).toBe(1);
  });

  it("keeps the refresh idle while a read is in flight", () => {
    const reads = latestReads();
    const slow = controlledLoad();
    void reads.apply(
      () => slow.promise,
      () => {},
    );
    let ran = 0;
    reads.whenIdle(() => {
      ran += 1;
    });
    expect(ran).toBe(0);
    slow.resolve("done");
  });
});
