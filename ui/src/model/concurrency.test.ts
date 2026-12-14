import { describe, expect, it, vi } from "vitest";
import { settleLimited } from "./concurrency";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("settleLimited", () => {
  it("returns the results in item order whatever order the answers arrive in", async () => {
    const settled = await settleLimited([1, 2, 3, 4], 4, async (item) => {
      await pause((5 - item) * 5);
      return item * 10;
    });
    expect(settled).toEqual([
      { status: "fulfilled", value: 10 },
      { status: "fulfilled", value: 20 },
      { status: "fulfilled", value: 30 },
      { status: "fulfilled", value: 40 },
    ]);
  });

  it.each([
    { items: 10, width: 3, peak: 3 },
    { items: 2, width: 5, peak: 2 },
  ])(
    "never runs more than the width at once, and fills it when there are items",
    async ({ items, width, peak: expected }) => {
      let inFlight = 0;
      let peak = 0;
      await settleLimited(
        Array.from({ length: items }, (_, index) => index),
        width,
        async () => {
          inFlight += 1;
          peak = Math.max(peak, inFlight);
          await pause(1);
          inFlight -= 1;
        },
      );
      expect(peak).toBe(expected);
    },
  );

  it("returns nothing and runs nothing for an empty list", async () => {
    const run = vi.fn();
    expect(await settleLimited([], 4, run)).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });

  it("settles a rejected item as rejected and keeps the others", async () => {
    const cause = new Error("boom");
    const settled = await settleLimited([1, 2, 3], 2, async (item) => {
      if (item === 2) {
        throw cause;
      }
      return item;
    });
    expect(settled).toEqual([
      { status: "fulfilled", value: 1 },
      { status: "rejected", reason: cause },
      { status: "fulfilled", value: 3 },
    ]);
  });
});
