import { describe, expect, it } from "vitest";
import { exclusively } from "./exclusive";

describe("exclusively", () => {
  it("runs the task once and holds the lock only while it runs", async () => {
    const lock = { held: false };
    let heldDuring = false;
    const ran = await exclusively(lock, async () => {
      heldDuring = lock.held;
    });
    expect(ran).toBe(true);
    expect(heldDuring).toBe(true);
    expect(lock.held).toBe(false);
  });

  it("drops a second run while the first still holds the lock", async () => {
    const lock = { held: false };
    let calls = 0;
    const slow = exclusively(lock, async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    const second = await exclusively(lock, async () => {
      calls += 1;
    });
    await slow;
    expect(second).toBe(false);
    expect(calls).toBe(1);
  });

  it("releases the lock when the task fails", async () => {
    const lock = { held: false };
    await expect(
      exclusively(lock, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(lock.held).toBe(false);
  });
});
