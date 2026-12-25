import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { growingSlices, type Slices, sliceRows } from "./slices.svelte";

let frames = new Map<number, FrameRequestCallback>();
let stop = () => {};

beforeEach(() => {
  frames = new Map();
  let last = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    last += 1;
    frames.set(last, callback);
    return last;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

function mounted(initial: number) {
  let total = $state(initial);
  let slices!: Slices;
  stop = $effect.root(() => {
    slices = growingSlices(() => total);
  });
  flushSync();
  return {
    shown: () => slices.shown,
    resize: (next: number) => {
      total = next;
      flushSync();
    },
  };
}

function nextFrame() {
  const due = [...frames.values()];
  frames.clear();
  for (const callback of due) {
    callback(0);
  }
  flushSync();
}

describe("growingSlices", () => {
  it("montre une première tranche, puis une de plus par image jusqu'à la dernière ligne", () => {
    const view = mounted(sliceRows * 2 + 1);
    expect(view.shown()).toBe(sliceRows);
    nextFrame();
    expect(view.shown()).toBe(sliceRows * 2);
    nextFrame();
    expect(view.shown()).toBe(sliceRows * 2 + 1);
    expect(frames.size).toBe(0);
  });

  it("reprend quand la liste s'allonge une fois tout montré", () => {
    const view = mounted(2);
    expect(view.shown()).toBe(2);
    view.resize(sliceRows + 1);
    expect(view.shown()).toBe(sliceRows);
    nextFrame();
    expect(view.shown()).toBe(sliceRows + 1);
  });

  it("ne demande plus d'image une fois la vue fermée", () => {
    mounted(sliceRows * 3);
    expect(frames.size).toBe(1);
    stop();
    expect(frames.size).toBe(0);
  });
});
