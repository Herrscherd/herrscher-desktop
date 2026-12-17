import { describe, expect, it } from "vitest";
import type { Failure } from "../daemon";
import { applyLatest, latestRequests } from "./latestRequests";
import {
  applyIfOnScreen,
  isSessionBusy,
  runSessionAction,
  settleSessionAction,
} from "./sessionAction";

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

describe("isSessionBusy", () => {
  it("is true for the session whose action runs, and for no other", async () => {
    const first = controlled();
    const running = runSessionAction("busy-a", () => first.gate.then(() => null));
    expect(isSessionBusy("busy-a")).toBe(true);
    expect(isSessionBusy("busy-b")).toBe(false);
    first.finish();
    await running;
    expect(isSessionBusy("busy-a")).toBe(false);
  });

  it("stays busy for a session whose action still runs when another one ends first", async () => {
    const first = controlled();
    const running = runSessionAction("busy-c", () => first.gate.then(() => null));
    await runSessionAction("busy-d", async () => null);
    expect(isSessionBusy("busy-c")).toBe(true);
    first.finish();
    await running;
  });
});

describe("settleSessionAction", () => {
  it("refreshes the session on screen after a failed action too", async () => {
    const refreshed: string[] = [];
    await settleSessionAction(
      "A",
      () => "A",
      refused,
      async (name) => {
        refreshed.push(name);
      },
      () => {},
    );
    expect(refreshed).toEqual(["A"]);
  });

  it("does not refresh when no session is on screen", async () => {
    const refreshed: string[] = [];
    await settleSessionAction(
      "A",
      () => "",
      null,
      async (name) => {
        refreshed.push(name);
      },
      () => {},
    );
    expect(refreshed).toEqual([]);
  });

  it("runs the after step only when the action succeeded on the session on screen", async () => {
    const steps: string[] = [];
    await settleSessionAction(
      "A",
      () => "A",
      null,
      async () => {},
      () => {},
      () => steps.push("after"),
    );
    expect(steps).toEqual(["after"]);
  });

  it("does not run the after step when the session on screen is another one", async () => {
    const steps: string[] = [];
    await settleSessionAction(
      "A",
      () => "B",
      null,
      async () => {},
      () => {},
      () => steps.push("after"),
    );
    expect(steps).toEqual([]);
  });

  it("does not run the after step when the action failed", async () => {
    const steps: string[] = [];
    await settleSessionAction(
      "A",
      () => "A",
      refused,
      async () => {},
      () => {},
      () => steps.push("after"),
    );
    expect(steps).toEqual([]);
  });

  it("refreshes the session on screen after an action that ran on another one", async () => {
    const onScreen = "B";
    const shown: string[] = [];
    const start = latestRequests();
    const answers: Array<() => void> = [];
    const load = (name: string) =>
      new Promise<string>((resolve) => answers.push(() => resolve(name)));
    const refresh = (name: string) =>
      applyLatest(
        start,
        () => load(name),
        (value) => shown.push(value),
      );
    const pendingOnScreen = refresh(onScreen);
    const settled = settleSessionAction(
      "A",
      () => onScreen,
      null,
      refresh,
      () => {},
    );
    for (const answer of answers.reverse()) {
      answer();
    }
    await Promise.all([pendingOnScreen, settled]);
    expect(shown).toEqual(["B"]);
  });
  it("does not show the failure of an action that ran on another session", async () => {
    const shown: Array<Failure | null> = [];
    await settleSessionAction(
      "A",
      () => "B",
      refused,
      async () => {},
      (failure) => {
        shown.push(failure);
      },
    );
    expect(shown).toEqual([]);
  });

  it("shows the failure when the session on screen is the one that ran the action", async () => {
    const shown: Array<Failure | null> = [];
    await settleSessionAction(
      "A",
      () => "A",
      refused,
      async () => {},
      (failure) => {
        shown.push(failure);
      },
    );
    expect(shown).toEqual([refused]);
  });
});

describe("applyIfOnScreen", () => {
  it("applies the value when the session on screen is still the one that was loaded", async () => {
    const applied: string[] = [];
    await applyIfOnScreen(
      "B",
      () => "B",
      async () => "data-B",
      (value) => {
        applied.push(value);
      },
    );
    expect(applied).toEqual(["data-B"]);
  });

  it("drops the value when another session came on screen while loading", async () => {
    const applied: string[] = [];
    let onScreen = "B";
    const loading = controlled();
    const applying = applyIfOnScreen(
      "B",
      () => onScreen,
      () => loading.gate.then(() => "data-B"),
      (value) => {
        applied.push(value);
      },
    );
    onScreen = "C";
    loading.finish();
    await applying;
    expect(applied).toEqual([]);
  });
});
