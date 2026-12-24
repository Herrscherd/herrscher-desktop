import { describe, expect, it, vi } from "vitest";
import {
  daemonResource,
  isStale,
  readAbandonMilliseconds,
  readingOfListing,
  sectionState,
} from "./daemonResource.svelte";
import type { Listing, Reading } from "./listing";

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function clock(start: number) {
  let now = start;
  return {
    now: () => now,
    set: (next: number) => {
      now = next;
    },
  };
}

function readsOf<T>(...readings: Reading<T>[]): () => Promise<Reading<T>> {
  const queue = [...readings];
  return async () => {
    const next = queue.shift();
    if (next === undefined) {
      throw new Error("no reading left");
    }
    return next;
  };
}

const down = { code: "daemon_unreachable" as const, detail: "socket" };
const live = { online: () => true };
const offline = { online: () => false };

describe("daemonResource reads", () => {
  it("starts with no value, no failure and no read instant", () => {
    const resource = daemonResource(async () => ({ ok: true, value: 1 }), live);
    expect(resource.value).toBeNull();
    expect(resource.failure).toBeNull();
    expect(resource.readAt).toBeNull();
    expect(resource.reading).toBeNull();
  });

  it("keeps the value and the instant of the last successful read", async () => {
    const time = clock(100);
    const resource = daemonResource(readsOf<number>({ ok: true, value: 7 }), {
      ...live,
      now: time.now,
    });
    await resource.reload();
    expect(resource.value).toBe(7);
    expect(resource.readAt).toBe(100);
    expect(resource.reading).toEqual({ ok: true, value: 7 });
  });

  it("ignores a late response that a newer reload has superseded", async () => {
    const first = deferred<Reading<number>>();
    const second = deferred<Reading<number>>();
    const answers = [first.promise, second.promise];
    const resource = daemonResource(() => {
      const next = answers.shift();
      if (next === undefined) {
        throw new Error("no answer left");
      }
      return next;
    }, live);
    const older = resource.reload();
    const newer = resource.reload();
    second.resolve({ ok: true, value: 2 });
    await newer;
    first.resolve({ ok: true, value: 1 });
    await older;
    expect(resource.value).toBe(2);
  });

  it("keeps the last good value and its instant when a read fails", async () => {
    const time = clock(100);
    const resource = daemonResource(
      readsOf<string>({ ok: true, value: "kept" }, { ok: false, failure: down }),
      { ...live, now: time.now },
    );
    await resource.reload();
    time.set(200);
    await resource.reload();
    expect(resource.value).toBe("kept");
    expect(resource.failure).toEqual(down);
    expect(resource.readAt).toBe(100);
    expect(resource.reading).toEqual({ ok: false, failure: down });
  });

  it("turns an exception from the load into a pipe_broken failure", async () => {
    const resource = daemonResource<number>(async () => {
      throw new Error("boom");
    }, live);
    await resource.reload();
    expect(resource.value).toBeNull();
    expect(resource.failure?.code).toBe("pipe_broken");
    expect(resource.failure?.detail).toContain("boom");
  });

  it("clears the failure once the daemon answers again", async () => {
    const resource = daemonResource(
      readsOf<number>({ ok: false, failure: down }, { ok: true, value: 3 }),
      live,
    );
    await resource.reload();
    expect(resource.failure).toEqual(down);
    await resource.reload();
    expect(resource.failure).toBeNull();
    expect(resource.value).toBe(3);
  });

  it("reads a listing as its items, and passes a failed listing through", () => {
    const listed: Listing<string> = { ok: true, items: ["a", "b"] };
    expect(readingOfListing(listed)).toEqual({ ok: true, value: ["a", "b"] });
    const failed: Listing<string> = { ok: false, failure: down };
    expect(readingOfListing(failed)).toEqual({ ok: false, failure: down });
  });
});

describe("daemonResource section state", () => {
  it("shows the loading state while online before any value", () => {
    expect(sectionState(true, null, null)).toBe("loading");
  });

  it("shows the offline state while offline before any value", () => {
    expect(sectionState(false, null, null)).toBe("offline");
  });

  it("shows the content whenever a value is held", () => {
    expect(sectionState(true, 1, null)).toBe("content");
    expect(sectionState(false, 1, null)).toBe("content");
  });

  it("shows the failure before the content, even when a value is held", () => {
    expect(sectionState(true, 1, down)).toBe("failure");
    expect(sectionState(false, null, down)).toBe("failure");
  });

  it("is stale while offline once a value was read, even if a later read failed", async () => {
    const resource = daemonResource(
      readsOf<number>({ ok: true, value: 1 }, { ok: false, failure: down }),
      offline,
    );
    await resource.reload();
    expect(resource.stale).toBe(true);
    await resource.reload();
    expect(resource.failure).toEqual(down);
    expect(resource.stale).toBe(true);
  });

  it("is not stale while online, nor while offline before any value was read", async () => {
    const online = daemonResource(readsOf<number>({ ok: true, value: 1 }), live);
    await online.reload();
    expect(online.stale).toBe(false);
    const never = daemonResource(readsOf<number>(), offline);
    expect(never.stale).toBe(false);
  });

  it("is stale only while offline with a read instant", () => {
    expect(isStale(false, 100)).toBe(true);
    expect(isStale(true, 100)).toBe(false);
    expect(isStale(false, null)).toBe(false);
  });
});

describe("daemonResource abandon and refresh", () => {
  it("refreshes on a tick only when no read is in flight", () => {
    vi.useFakeTimers();
    const time = clock(0);
    let reads = 0;
    const resource = daemonResource(
      () => {
        reads += 1;
        return new Promise<Reading<number>>(() => undefined);
      },
      { ...live, now: time.now, abandonAfter: readAbandonMilliseconds },
    );
    const stop = resource.refreshEvery(30_000);
    vi.advanceTimersByTime(30_000);
    expect(reads).toBe(1);
    vi.advanceTimersByTime(30_000);
    expect(reads).toBe(1);
    time.set(readAbandonMilliseconds);
    vi.advanceTimersByTime(30_000);
    expect(reads).toBe(2);
    stop();
    vi.useRealTimers();
  });

  it("does not refresh on a tick while the daemon is offline", () => {
    vi.useFakeTimers();
    let reads = 0;
    let up = true;
    const resource = daemonResource(
      async () => {
        reads += 1;
        return { ok: true, value: reads };
      },
      { online: () => up },
    );
    const stop = resource.refreshEvery(30_000);
    up = false;
    vi.advanceTimersByTime(90_000);
    expect(reads).toBe(0);
    stop();
    vi.useRealTimers();
  });

  it("applies a read that outlives the tick", async () => {
    vi.useFakeTimers();
    const answer = deferred<Reading<number>>();
    let reads = 0;
    const resource = daemonResource(() => {
      reads += 1;
      return answer.promise;
    }, live);
    const stop = resource.refreshEvery(30_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(reads).toBe(1);
    stop();
    answer.resolve({ ok: true, value: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(resource.value).toBe(1);
    vi.useRealTimers();
  });

  it("releases the refresh when a read is rejected", async () => {
    vi.useFakeTimers();
    let reads = 0;
    const resource = daemonResource(async () => {
      reads += 1;
      if (reads === 1) {
        throw new Error("boom");
      }
      return { ok: true, value: 7 };
    }, live);
    const stop = resource.refreshEvery(30_000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(resource.failure?.code).toBe("pipe_broken");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(reads).toBe(2);
    expect(resource.value).toBe(7);
    stop();
    vi.useRealTimers();
  });

  it("applies an abandoned read that answers later when no newer read superseded it", async () => {
    const time = clock(0);
    const answer = deferred<Reading<number>>();
    const resource = daemonResource(() => answer.promise, {
      ...live,
      now: time.now,
      abandonAfter: readAbandonMilliseconds,
    });
    const done = resource.reload();
    time.set(readAbandonMilliseconds);
    answer.resolve({ ok: true, value: 5 });
    await done;
    expect(resource.value).toBe(5);
  });
});
