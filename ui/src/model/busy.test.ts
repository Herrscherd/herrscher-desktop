import { describe, expect, it } from "vitest";
import { whileBusy } from "./busy";

describe("whileBusy", () => {
  it("holds busy while the task runs and releases it after", async () => {
    const states: boolean[] = [];
    const result = await whileBusy(
      (busy) => states.push(busy),
      async () => "done",
    );
    expect(result).toBe("done");
    expect(states).toEqual([true, false]);
  });

  it("releases busy when the task throws", async () => {
    const states: boolean[] = [];
    await expect(
      whileBusy(
        (busy) => states.push(busy),
        async () => {
          throw new Error("pipe");
        },
      ),
    ).rejects.toThrow("pipe");
    expect(states).toEqual([true, false]);
  });
});
