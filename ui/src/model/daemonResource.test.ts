import { describe, expect, it } from "vitest";
import { daemonResource, isStale, readingOfListing, sectionState } from "./daemonResource.svelte";
import type { Listing, Reading } from "./listing";
import { maxRevisionAttempts } from "./profileSync";

interface Doc {
  rev: string;
  body: string;
}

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

describe("daemonResource reads", () => {
  it("starts with no value, no failure and no read instant", () => {
    const resource = daemonResource(async () => ({ ok: true, value: 1 }));
    expect(resource.value).toBeNull();
    expect(resource.failure).toBeNull();
    expect(resource.readAt).toBeNull();
    expect(resource.reading).toBeNull();
  });

  it("keeps the value and the instant of the last successful read", async () => {
    const time = clock(100);
    const resource = daemonResource(readsOf<number>({ ok: true, value: 7 }), { now: time.now });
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
    });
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
      { now: time.now },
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
    });
    await resource.reload();
    expect(resource.value).toBeNull();
    expect(resource.failure?.code).toBe("pipe_broken");
    expect(resource.failure?.detail).toContain("boom");
  });

  it("clears the failure once the daemon answers again", async () => {
    const resource = daemonResource(
      readsOf<number>({ ok: false, failure: down }, { ok: true, value: 3 }),
    );
    await resource.reload();
    expect(resource.failure).toEqual(down);
    await resource.reload();
    expect(resource.failure).toBeNull();
    expect(resource.value).toBe(3);
  });

  it("is pending from the reload until the latest read settles", async () => {
    const answer = deferred<Reading<number>>();
    const resource = daemonResource(() => answer.promise);
    const done = resource.reload();
    expect(resource.pending).toBe(true);
    answer.resolve({ ok: true, value: 1 });
    await done;
    expect(resource.pending).toBe(false);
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

  it("is stale only while offline and after a successful read", () => {
    expect(isStale(false, 100)).toBe(true);
    expect(isStale(true, 100)).toBe(false);
    expect(isStale(false, null)).toBe(false);
  });
});

describe("daemonResource writes", () => {
  it("saves with the revision it read, then reloads the new state", async () => {
    const docs: Doc[] = [
      { rev: "r1", body: "old" },
      { rev: "r2", body: "new" },
    ];
    const resource = daemonResource(async () => ({ ok: true, value: docs.shift() as Doc }), {
      revisionOf: (doc) => doc.rev,
    });
    await resource.reload();
    const seen: string[] = [];
    const settled = await resource.write(async (revision) => {
      seen.push(revision);
      return { kind: "saved" };
    });
    expect(settled).toEqual({ kind: "saved" });
    expect(seen).toEqual(["r1"]);
    expect(resource.value?.body).toBe("new");
  });

  it("reports a refused write when the revision did not move", async () => {
    const resource = daemonResource(async () => ({ ok: true, value: { rev: "r1" } }), {
      revisionOf: (doc: { rev: string }) => doc.rev,
    });
    await resource.reload();
    const settled = await resource.write(async () => ({ kind: "refused", reason: "locked" }));
    expect(settled).toEqual({ kind: "refused", reason: "locked" });
  });

  it("retries with the fresh revision when the revision moved", async () => {
    let revision = 0;
    const resource = daemonResource(async () => ({ ok: true, value: { rev: `r${revision}` } }), {
      revisionOf: (doc: { rev: string }) => doc.rev,
    });
    await resource.reload();
    const seen: string[] = [];
    const settled = await resource.write(async (known) => {
      seen.push(known);
      if (seen.length === 1) {
        revision += 1;
        return { kind: "refused", reason: "moved" };
      }
      return { kind: "saved" };
    });
    expect(settled).toEqual({ kind: "saved" });
    expect(seen).toEqual(["r0", "r1"]);
  });

  it("gives a conflict after the maximum attempts when the revision keeps moving", async () => {
    let revision = 0;
    const resource = daemonResource(async () => ({ ok: true, value: { rev: `r${revision}` } }), {
      revisionOf: (doc: { rev: string }) => doc.rev,
    });
    await resource.reload();
    let attempts = 0;
    const settled = await resource.write(async () => {
      attempts += 1;
      revision += 1;
      return { kind: "refused", reason: "moved" };
    });
    expect(settled).toEqual({ kind: "conflict" });
    expect(attempts).toBe(maxRevisionAttempts);
  });

  it("returns a failed write as is, without reloading", async () => {
    let loads = 0;
    const resource = daemonResource(
      async () => {
        loads += 1;
        return { ok: true, value: { rev: "r1" } };
      },
      { revisionOf: (doc: { rev: string }) => doc.rev },
    );
    await resource.reload();
    const before = loads;
    const settled = await resource.write(async () => ({ kind: "failed", failure: down }));
    expect(settled).toEqual({ kind: "failed", failure: down });
    expect(loads).toBe(before);
  });

  it("refuses to write when no revision is known", async () => {
    const resource = daemonResource(async () => ({ ok: true, value: { rev: "r1" } }));
    await resource.reload();
    const settled = await resource.write(async () => ({ kind: "saved" }));
    expect(settled).toEqual({
      kind: "failed",
      failure: { code: "reply_unreadable", detail: "revision" },
    });
  });
});
