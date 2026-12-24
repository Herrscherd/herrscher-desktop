import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { type DaemonResource, daemonResource } from "./daemonResource.svelte";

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
      void resource.pending;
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
