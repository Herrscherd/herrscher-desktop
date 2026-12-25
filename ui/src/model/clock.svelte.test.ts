import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import { DaemonClock } from "./clock.svelte";

const localNow = Date.UTC(2026, 11, 16, 10, 0);
const daemonAt = Date.UTC(2026, 11, 16, 14, 8, 40);

describe("DaemonClock on screen", () => {
  it("shows the daemon time as soon as it is measured, while the local clock stands still", () => {
    const clock = new DaemonClock();
    const shown: (number | null)[] = [];
    const stop = $effect.root(() => {
      $effect(() => {
        shown.push(clock.at(localNow));
      });
    });
    flushSync();
    clock.measure({ sentAt: localNow, receivedAt: localNow, daemonAt, probe: "shallow" });
    flushSync();
    stop();
    expect(shown).toEqual([null, daemonAt]);
  });
});
