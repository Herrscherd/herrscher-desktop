import { describe, expect, it } from "vitest";
import { type BranchChoices, branchChoicesLoader } from "./branchChoices";
import type { Reading } from "./listing";
import type { BranchList } from "./worktrees";

interface Pending {
  project: string;
  answer: (value: Reading<BranchList>) => void;
}

function harness() {
  const calls: string[] = [];
  const applied: BranchChoices[] = [];
  const pending: Pending[] = [];
  const load = (project: string) =>
    new Promise<Reading<BranchList>>((answer) => {
      calls.push(project);
      pending.push({ project, answer });
    });
  const loader = branchChoicesLoader(load, (choices) => {
    applied.push(choices);
  });
  const reply = async (project: string) => {
    const request = pending.find((entry) => entry.project === project);
    request?.answer({ ok: true, value: { project, current: "", default: "main", checkedOut: [] } });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { calls, applied, loader, reply, last: () => applied.at(-1) };
}

describe("branchChoicesLoader", () => {
  it("drops a reply for a project whose field was cleared while the request was in flight", async () => {
    const run = harness();
    void run.loader("work");
    void run.loader("");
    await run.reply("work");
    expect(run.last()).toBeNull();
    expect(run.calls).toEqual(["work"]);
  });

  it("clears the previous choices as soon as a new project is requested", async () => {
    const run = harness();
    void run.loader("a");
    await run.reply("a");
    expect(run.last()?.ok).toBe(true);
    void run.loader("b");
    expect(run.last()).toBeNull();
  });

  it("keeps only the latest project when the replies arrive out of order", async () => {
    const run = harness();
    void run.loader("a");
    void run.loader("b");
    await run.reply("a");
    expect(run.last()).toBeNull();
    await run.reply("b");
    expect(run.last()).toEqual({
      ok: true,
      value: { project: "b", current: "", default: "main", checkedOut: [] },
    });
  });

  it("applies the reply of the project that is still the latest", async () => {
    const run = harness();
    void run.loader("a");
    await run.reply("a");
    expect(run.last()).toMatchObject({ ok: true, value: { project: "a" } });
  });
});
