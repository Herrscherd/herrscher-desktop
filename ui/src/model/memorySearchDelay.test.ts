import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySearchDelayMs, scheduleMemorySearch } from "./memorySearch";

describe("scheduleMemorySearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("attend 250 ms avant de lancer la recherche", () => {
    const run = vi.fn();
    scheduleMemorySearch(run);

    vi.advanceTimersByTime(memorySearchDelayMs - 1);
    expect(run).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("ne lance pas la recherche si elle est annulée avant le délai", () => {
    const run = vi.fn();
    const cancel = scheduleMemorySearch(run);

    vi.advanceTimersByTime(100);
    cancel();
    vi.advanceTimersByTime(memorySearchDelayMs);

    expect(run).not.toHaveBeenCalled();
  });

  it("vaut 250 ms", () => {
    expect(memorySearchDelayMs).toBe(250);
  });
});
