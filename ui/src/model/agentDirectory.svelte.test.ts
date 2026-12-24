import { flushSync } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import { agentDirectory } from "./agentDirectory.svelte";
import type { AgentOption } from "./agents";
import type { DaemonResource } from "./daemonResource.svelte";
import type { Listing } from "./listing";

interface Mounted {
  directory: () => DaemonResource<AgentOption[]>;
  reads: () => number;
  settle: () => Promise<void>;
  turn: (online: boolean) => Promise<void>;
}

let stop = () => {};
afterEach(() => stop());

const coder: AgentOption = { name: "coder", tags: [] } as unknown as AgentOption;

function mounted(initial: boolean): Mounted {
  let online = $state(initial);
  let reads = 0;
  let directory!: DaemonResource<AgentOption[]>;
  stop = $effect.root(() => {
    directory = agentDirectory(
      async (): Promise<Listing<AgentOption>> => {
        reads += 1;
        return { ok: true, items: [coder] };
      },
      () => online,
    );
    $effect(() => {
      void directory.value;
    });
  });
  const settle = async () => {
    flushSync();
    await new Promise((done) => setTimeout(done, 0));
    flushSync();
  };
  return {
    directory: () => directory,
    reads: () => reads,
    settle,
    turn: async (next) => {
      online = next;
      await settle();
    },
  };
}

describe("agentDirectory follows the workspace", () => {
  it("reads nothing while the workspace is offline", async () => {
    const view = mounted(false);
    await view.settle();
    expect(view.reads()).toBe(0);
    expect(view.directory().value).toBeNull();
  });

  it("reads the agents when the workspace comes back online", async () => {
    const view = mounted(false);
    await view.turn(true);
    expect(view.reads()).toBe(1);
    expect(view.directory().value).toEqual([coder]);
  });

  it("reads again each time the workspace returns online", async () => {
    const view = mounted(true);
    await view.settle();
    await view.turn(false);
    await view.turn(true);
    expect(view.reads()).toBe(2);
  });
});
