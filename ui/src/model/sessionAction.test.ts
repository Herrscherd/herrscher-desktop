import { describe, expect, it } from "vitest";
import type { Failure } from "../daemon";
import { runSessionAction } from "./sessionAction";

const refused: Failure = { code: "command_refused", detail: "x" };

function controlled() {
  let finish: () => void = () => {};
  const gate = new Promise<void>((done) => {
    finish = done;
  });
  return { gate, finish };
}

describe("runSessionAction", () => {
  it("returns the failure of the action it ran", async () => {
    const outcome = await runSessionAction("refonte-api", async () => refused);
    expect(outcome).toEqual({ status: "done", failure: refused });
  });

  it("returns a success when the action succeeds", async () => {
    const outcome = await runSessionAction("refonte-api", async () => null);
    expect(outcome).toEqual({ status: "done", failure: null });
  });

  it("refuses a second action on the same session while the first runs, without running it", async () => {
    const first = controlled();
    let secondRan = false;
    const running = runSessionAction("refonte-api", () => first.gate.then(() => null));
    const blocked = await runSessionAction("refonte-api", async () => {
      secondRan = true;
      return null;
    });
    expect(blocked).toEqual({ status: "busy" });
    expect(secondRan).toBe(false);
    first.finish();
    await running;
  });

  it("lets another session run while one is busy", async () => {
    const first = controlled();
    const running = runSessionAction("refonte-api", () => first.gate.then(() => null));
    const other = await runSessionAction("autre", async () => null);
    expect(other).toEqual({ status: "done", failure: null });
    first.finish();
    await running;
  });

  it("releases the session once the action has settled, even when it throws", async () => {
    await expect(
      runSessionAction("refonte-api", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    const after = await runSessionAction("refonte-api", async () => null);
    expect(after).toEqual({ status: "done", failure: null });
  });
});
