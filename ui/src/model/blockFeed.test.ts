import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import { pluginCall } from "../verbs/call";
import {
  Feed,
  type FeedState,
  feedKey,
  feedStateOf,
  readTimeoutMilliseconds,
  refreshMilliseconds,
} from "./blockFeed";

const translate = translator("fr");

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: "", output: "" } } as CommandOutcome;
}

function refused(reason: string): CommandOutcome {
  return { ok: true, reply: { kind: "refused", reason, notice: "" } } as CommandOutcome;
}

function failed(detail: string): CommandOutcome {
  return { ok: false, failure: { code: "daemon_unreachable", detail } } as CommandOutcome;
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("feedStateOf", () => {
  it("reads the value at the select pointer", () => {
    expect(feedStateOf(done('{"items":[1,2]}'), "/items", translate)).toEqual({
      kind: "ready",
      value: [1, 2],
    });
  });

  it("reports an empty selection as empty", () => {
    expect(feedStateOf(done('{"items":[]}'), "/items", translate)).toEqual({ kind: "empty" });
    expect(feedStateOf(done("{}"), "/items", translate)).toEqual({ kind: "empty" });
  });

  it("reports a refused reply with its reason", () => {
    expect(feedStateOf(refused("locked"), "", translate)).toEqual({
      kind: "failed",
      cause: "refused",
      detail: "locked",
    });
  });

  it("gives the fallback text to a refused reply without reason", () => {
    expect(feedStateOf(refused(""), "", translate)).toEqual({
      kind: "failed",
      cause: "refused",
      detail: translate("daemon.noDetail"),
    });
  });

  it("reports a daemon failure with its detail", () => {
    expect(feedStateOf(failed("socket gone"), "", translate)).toEqual({
      kind: "failed",
      cause: "daemon",
      detail: "socket gone",
    });
  });

  it("gives the fallback text to a daemon failure without detail", () => {
    expect(feedStateOf(failed(""), "", translate)).toEqual({
      kind: "failed",
      cause: "daemon",
      detail: translate("daemon.noDetail"),
    });
  });

  it("gives the fallback text to a reply that is not JSON", () => {
    expect(feedStateOf(done("pas du json"), "", translate)).toEqual({
      kind: "failed",
      cause: "unreadable",
      detail: translate("daemon.noDetail"),
    });
  });
});

describe("refreshMilliseconds", () => {
  it("never refreshes more often than every five seconds", () => {
    expect(refreshMilliseconds(1)).toBe(5000);
  });

  it("uses the period the contract asks for above the floor", () => {
    expect(refreshMilliseconds(30)).toBe(30_000);
  });

  it("does not refresh at all when the period is zero", () => {
    expect(refreshMilliseconds(0)).toBeNull();
  });
});

describe("Feed", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads once at start and publishes the result", async () => {
    const published: FeedState[] = [];
    const read = vi.fn(async () => done('{"name":"alpha"}'));
    const feed = new Feed({
      translate,
      call: pluginCall(["sessions", "list"], {}, false),
      select: "/name",
      everySeconds: 0,
      read,
      publish: (state) => published.push(state),
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledWith(pluginCall(["sessions", "list"], {}, false));
    expect(read).toHaveBeenCalledTimes(1);
    expect(published).toEqual([{ kind: "ready", value: "alpha" }]);
    feed.stop();
  });

  it("does not schedule a refresh when the period is zero", async () => {
    const read = vi.fn(async () => done("{}"));
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 0,
      read,
      publish: () => {},
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(1);
    feed.stop();
  });

  it("refreshes at the period and never faster than five seconds", async () => {
    const read = vi.fn(async () => done("{}"));
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 1,
      read,
      publish: () => {},
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(4_999);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(2);
    feed.stop();
  });

  it("stops refreshing once stopped", async () => {
    const read = vi.fn(async () => done("{}"));
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 5,
      read,
      publish: () => {},
    });
    feed.start();
    feed.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("ignores an answer that arrives after it was stopped", async () => {
    const pending = deferred<CommandOutcome>();
    const published: FeedState[] = [];
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 0,
      read: () => pending.promise,
      publish: (state) => published.push(state),
    });
    feed.start();
    feed.stop();
    pending.resolve(done("{}"));
    await vi.advanceTimersByTimeAsync(0);
    expect(published).toEqual([]);
  });

  it("does not start a second read while one is in flight", async () => {
    const read = vi.fn(() => new Promise<CommandOutcome>(() => {}));
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 5,
      read,
      publish: () => {},
    });
    feed.start();
    feed.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    feed.stop();
  });

  it("keeps one refresh timer across repeated starts and reads nothing after stop", async () => {
    const read = vi.fn(() => Promise.resolve(done("[1]")));
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 5,
      read,
      publish: () => {},
    });
    feed.start();
    feed.start();
    await vi.advanceTimersByTimeAsync(0);
    feed.stop();
    const readsAtStop = read.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(readsAtStop);
  });

  it("publishes once a read answered after a stop and a restart, without a second read", async () => {
    const answer = deferred<CommandOutcome>();
    const read = vi.fn(() => answer.promise);
    const published: FeedState[] = [];
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 30,
      read,
      publish: (state) => published.push(state),
    });
    feed.start();
    feed.stop();
    feed.start();
    answer.resolve(done("[1]"));
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    expect(published).toEqual([{ kind: "ready", value: [1] }]);
    feed.stop();
  });

  it("publishes a timeout failure when a read never answers, then reads again on the next tick", async () => {
    let calls = 0;
    const read = vi.fn(() => {
      calls += 1;
      return calls === 1 ? new Promise<CommandOutcome>(() => {}) : Promise.resolve(done("[1]"));
    });
    const published: FeedState[] = [];
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 30,
      read,
      publish: (state) => published.push(state),
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(published).toEqual([
      { kind: "failed", cause: "timeout", detail: translate("daemon.noDetail") },
    ]);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(published.at(-1)).toEqual({ kind: "ready", value: [1] });
    expect(read).toHaveBeenCalledTimes(2);
    feed.stop();
  });

  it("ignores the late answer of a read that the deadline already abandoned", async () => {
    const abandoned = deferred<CommandOutcome>();
    const fresh = deferred<CommandOutcome>();
    let calls = 0;
    const read = () => {
      const answer = calls === 0 ? abandoned.promise : fresh.promise;
      calls += 1;
      return answer;
    };
    const published: FeedState[] = [];
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 30,
      read,
      publish: (state) => published.push(state),
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.advanceTimersByTimeAsync(20_000);
    fresh.resolve(done("[2]"));
    await vi.advanceTimersByTimeAsync(0);
    abandoned.resolve(done("[1]"));
    await vi.advanceTimersByTimeAsync(0);
    expect(published.at(-1)).toEqual({ kind: "ready", value: [2] });
    feed.stop();
  });

  it("reads again on the tick after the previous answer has arrived", async () => {
    const first = deferred<CommandOutcome>();
    let calls = 0;
    const read = vi.fn(() => {
      calls += 1;
      return calls === 1 ? first.promise : Promise.resolve(done("{}"));
    });
    const feed = new Feed({
      translate,
      call: pluginCall(["x"], {}, false),
      select: "",
      everySeconds: 5,
      read,
      publish: () => {},
    });
    feed.start();
    await vi.advanceTimersByTimeAsync(4000);
    expect(read).toHaveBeenCalledTimes(1);
    first.resolve(done("{}"));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(2);
    feed.stop();
  });
});

describe("feedKey", () => {
  it("is the same for two bindings whose resolved params are equal", () => {
    const left = feedKey(["sessions", "list"], { status: "open", limit: "10" }, "/items", 30);
    const right = feedKey(["sessions", "list"], { limit: "10", status: "open" }, "/items", 30);
    expect(left).toBe(right);
  });

  it("changes when a resolved param changes", () => {
    expect(feedKey(["sessions", "list"], { status: "open" }, "", 30)).not.toBe(
      feedKey(["sessions", "list"], { status: "closed" }, "", 30),
    );
  });

  it("changes when the verb, the selection or the period changes", () => {
    const base = feedKey(["sessions", "list"], {}, "", 30);
    expect(feedKey(["agents", "list"], {}, "", 30)).not.toBe(base);
    expect(feedKey(["sessions", "list"], {}, "/items", 30)).not.toBe(base);
    expect(feedKey(["sessions", "list"], {}, "", 60)).not.toBe(base);
  });
});

describe("readTimeoutMilliseconds", () => {
  it("stays under the refresh period and never exceeds ten seconds", () => {
    expect(readTimeoutMilliseconds(5)).toBe(4999);
    expect(readTimeoutMilliseconds(30)).toBe(10_000);
    expect(readTimeoutMilliseconds(0)).toBe(10_000);
  });

  it("stays under the floor period when the interval is below it", () => {
    expect(readTimeoutMilliseconds(0.001)).toBe(4999);
  });
});
