import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { type DaemonResource, daemonResource } from "./daemonResource.svelte";
import type { Reading } from "./listing";

interface Mounted {
  resource: () => DaemonResource<number>;
  reads: () => number;
  settle: () => Promise<void>;
  turn: (online: boolean) => Promise<void>;
  relabel: (label: string) => Promise<void>;
}

let stop = () => {};
afterEach(() => stop());

function mounted(initial: boolean): Mounted {
  let online = $state(initial);
  let label = $state("first");
  let reads = 0;
  let resource!: DaemonResource<number>;
  stop = $effect.root(() => {
    resource = daemonResource(
      async () => {
        void label;
        reads += 1;
        return { ok: true, value: reads };
      },
      { online: () => online },
    );
    $effect(() => {
      void resource.value;
    });
  });
  const settle = async () => {
    flushSync();
    await new Promise((done) => setTimeout(done, 0));
    flushSync();
  };
  return {
    resource: () => resource,
    reads: () => reads,
    settle,
    turn: async (next) => {
      online = next;
      await settle();
    },
    relabel: async (next) => {
      label = next;
      await settle();
    },
  };
}

describe("daemonResource follows the daemon", () => {
  it("reads nothing while offline before any read", async () => {
    const view = mounted(false);
    await view.settle();
    expect(view.reads()).toBe(0);
    expect(view.resource().value).toBeNull();
  });

  it("reads once when the daemon comes online", async () => {
    const view = mounted(false);
    await view.turn(true);
    expect(view.reads()).toBe(1);
    expect(view.resource().value).toBe(1);
  });

  it("does not read again without a change of the daemon state", async () => {
    const view = mounted(true);
    await view.settle();
    expect(view.reads()).toBe(1);
    await view.settle();
    expect(view.reads()).toBe(1);
  });

  it("does not read again when a state the loader reads synchronously changes", async () => {
    const view = mounted(true);
    await view.settle();
    await view.relabel("second");
    expect(view.reads()).toBe(1);
  });

  it("is stale while offline once a value was read", async () => {
    const view = mounted(true);
    await view.settle();
    await view.turn(false);
    expect(view.reads()).toBe(1);
    expect(view.resource().stale).toBe(true);
  });

  it("reads once more at each return online", async () => {
    const view = mounted(true);
    await view.settle();
    await view.turn(false);
    await view.turn(true);
    expect(view.reads()).toBe(2);
    expect(view.resource().stale).toBe(false);
  });
});

interface Keyed {
  resource: () => DaemonResource<string>;
  loads: () => string[];
  settle: () => Promise<void>;
  setKey: (next: string) => Promise<void>;
  setOnline: (next: boolean) => Promise<void>;
}

function keyed(
  initialKey: string,
  answer: (key: string) => Promise<Reading<string>> = async (key) => ({
    ok: true,
    value: `value ${key}`,
  }),
  initialOnline = true,
): Keyed {
  let online = $state(initialOnline);
  let key = $state(initialKey);
  const loads: string[] = [];
  let resource!: DaemonResource<string>;
  stop = $effect.root(() => {
    resource = daemonResource(
      () => {
        loads.push(key);
        return answer(key);
      },
      { online: () => online, key: () => key },
    );
    $effect(() => {
      void resource.value;
      void resource.failure;
    });
  });
  const settle = async () => {
    flushSync();
    await new Promise((done) => setTimeout(done, 0));
    flushSync();
  };
  return {
    resource: () => resource,
    loads: () => loads,
    settle,
    setKey: async (next) => {
      key = next;
      await settle();
    },
    setOnline: async (next) => {
      online = next;
      await settle();
    },
  };
}

function gate<T>() {
  let open: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    open = done;
  });
  return { promise, open };
}

describe("keyed daemonResource", () => {
  it("reads the new key when the key changes", async () => {
    const view = keyed("a");
    await view.settle();
    await view.setKey("b");
    expect(view.loads()).toEqual(["a", "b"]);
    expect(view.resource().value).toBe("value b");
  });

  it("keeps no value of the previous key when the new key fails", async () => {
    const view = keyed("a", async (key) =>
      key === "a"
        ? { ok: true, value: "value a" }
        : { ok: false, failure: { code: "daemon_unreachable", detail: "socket" } },
    );
    await view.settle();
    await view.setKey("b");
    expect(view.resource().failure).not.toBeNull();
    expect(view.resource().value).toBeNull();
    expect(view.resource().readAt).toBeNull();
  });

  it("never shows the previous key's value, even before the effects run", async () => {
    const view = keyed("a");
    await view.settle();
    expect(view.resource().value).toBe("value a");
    view.setKey("b");
    expect(view.resource().value).toBeNull();
    expect(view.resource().readAt).toBeNull();
    expect(view.resource().stale).toBe(false);
  });

  it("ignores a late answer of the previous key", async () => {
    const late = gate<Reading<string>>();
    const view = keyed("a", (key) =>
      key === "a" ? late.promise : Promise.resolve({ ok: true, value: "value b" }),
    );
    await view.setKey("b");
    late.open({ ok: true, value: "value a" });
    await view.settle();
    expect(view.resource().value).toBe("value b");
  });

  it("drops the previous key's failure and kept value on a key change", async () => {
    let failA = false;
    const late = gate<Reading<string>>();
    const view = keyed("a", (key) =>
      key !== "a"
        ? late.promise
        : Promise.resolve(
            failA
              ? {
                  ok: false as const,
                  failure: { code: "daemon_unreachable" as const, detail: "socket" },
                }
              : { ok: true as const, value: "value a" },
          ),
    );
    await view.settle();
    failA = true;
    await view.resource().reload();
    expect(view.resource().failure).not.toBeNull();
    expect(view.resource().value).toBe("value a");
    void view.setKey("b");
    expect(view.resource().failure).toBeNull();
    expect(view.resource().value).toBeNull();
    expect(view.resource().readAt).toBeNull();
  });

  it("ignores a late answer of the previous key that arrives after a key change while offline", async () => {
    const late = gate<Reading<string>>();
    const view = keyed("a", (key) =>
      key === "a" ? late.promise : Promise.resolve({ ok: true, value: "value b" }),
    );
    await view.settle();
    await view.setOnline(false);
    await view.setKey("b");
    late.open({ ok: true, value: "value a" });
    await view.settle();
    expect(view.loads()).toEqual(["a"]);
    expect(view.resource().value).toBeNull();
    expect(view.resource().readAt).toBeNull();
  });

  it("reads the new key only when the daemon is back online", async () => {
    const view = keyed("a", undefined, false);
    await view.setKey("b");
    expect(view.loads()).toEqual([]);
    await view.setOnline(true);
    expect(view.loads()).toEqual(["b"]);
    expect(view.resource().value).toBe("value b");
  });
});
