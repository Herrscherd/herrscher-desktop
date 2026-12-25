import { describe, expect, it } from "vitest";
import { argvOf } from "../verbs/argv";
import type { VerbCall } from "../verbs/call";
import { removeWorktrees } from "./cleanup";
import type { WorktreeRow } from "./worktrees";

function row(name: string): WorktreeRow {
  return {
    path: `/repos/example/.herrscher-sessions/${name}/a1`,
    repo: "/repos/example",
    session: null,
    missing: false,
    broken: false,
    branch: `fix/${name}`,
    base: "origin/main",
    head: "abc",
    dirty: false,
    merged: true,
    size: null,
    freeSince: null,
  };
}

function argvOfCall(call: VerbCall): string[] {
  return argvOf(call.verb, call.input);
}

describe("removeWorktrees", () => {
  it("removes each row once and reports the failures", async () => {
    const calls: string[][] = [];
    const failures = await removeWorktrees([row("a"), row("b")], { held: false }, async (call) => {
      const argv = argvOfCall(call);
      calls.push(argv);
      return argv.includes("--instance=b") ? "refused" : null;
    });
    expect(calls).toHaveLength(2);
    expect(failures).toHaveLength(1);
    expect(failures?.[0]?.failure).toBe("refused");
  });

  it("skips rows that are not sessions worktrees", async () => {
    const outside: WorktreeRow = { ...row("c"), path: "/repos/example/other/c" };
    let calls = 0;
    await removeWorktrees([outside], { held: false }, async () => {
      calls += 1;
      return null;
    });
    expect(calls).toBe(0);
  });

  it("does not relaunch while a previous cleanup still holds the lock", async () => {
    const lock = { held: false };
    let calls = 0;
    const remove = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return null;
    };
    const first = removeWorktrees([row("a")], lock, remove);
    const second = await removeWorktrees([row("b")], lock, remove);
    await first;
    expect(second).toBeNull();
    expect(calls).toBe(1);
    expect(lock.held).toBe(false);
  });
});
