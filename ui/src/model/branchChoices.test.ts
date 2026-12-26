import { describe, expect, it } from "vitest";
import {
  announcedBranchNaming,
  type BranchChoices,
  branchListMessage,
  branchLoadDelay,
  branchPickerStatus,
  branchProjectOf,
  projectLoader,
} from "./branchChoices";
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
  const loader = projectLoader(load, (choices) => {
    applied.push(choices);
  });
  const reply = async (project: string) => {
    const request = pending.find((entry) => entry.project === project);
    request?.answer({
      ok: true,
      value: {
        project,
        repo: "",
        current: "",
        default: "main",
        checkedOut: [],
        local: [],
        localTruncated: false,
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { calls, applied, loader, reply, last: () => applied.at(-1) };
}

describe("projectLoader", () => {
  it("drops a reply for a project whose field was cleared while the request was in flight", async () => {
    const run = harness();
    void run.loader.request("work");
    run.loader.clear();
    await run.reply("work");
    expect(run.last()).toBeNull();
    expect(run.calls).toEqual(["work"]);
  });

  it("empties the shown choices at once when clear is called", async () => {
    const run = harness();
    void run.loader.request("a");
    await run.reply("a");
    expect(run.last()?.ok).toBe(true);
    run.loader.clear();
    expect(run.last()).toBeNull();
  });

  it("clears the previous choices as soon as a new project is requested", async () => {
    const run = harness();
    void run.loader.request("a");
    await run.reply("a");
    void run.loader.request("b");
    expect(run.last()).toBeNull();
  });

  it("keeps only the latest project when the replies arrive out of order", async () => {
    const run = harness();
    void run.loader.request("a");
    void run.loader.request("b");
    await run.reply("a");
    expect(run.last()).toBeNull();
    await run.reply("b");
    expect(run.last()).toEqual({
      ok: true,
      value: {
        project: "b",
        repo: "",
        current: "",
        default: "main",
        checkedOut: [],
        local: [],
        localTruncated: false,
      },
    });
  });

  it("never calls the verb for an empty project", async () => {
    const run = harness();
    void run.loader.request("");
    expect(run.calls).toEqual([]);
    expect(run.last()).toBeNull();
  });

  it("applies the reply of the project that is still the latest", async () => {
    const run = harness();
    void run.loader.request("a");
    await run.reply("a");
    expect(run.last()).toMatchObject({ ok: true, value: { project: "a" } });
  });
});

describe("branchProjectOf", () => {
  it("ignores surrounding spaces, so a trailing space does not count as a new project", () => {
    expect(branchProjectOf("work ")).toBe(branchProjectOf("work"));
    expect(branchProjectOf("  work")).toBe("work");
    expect(branchProjectOf("   ")).toBe("");
  });
});

describe("branchPickerStatus", () => {
  const list: Reading<BranchList> = {
    ok: true,
    value: {
      project: "work",
      repo: "",
      current: "",
      default: "main",
      checkedOut: [],
      local: [],
      localTruncated: false,
    },
  };

  it("is idle without a project, loading while the choices are unknown", () => {
    expect(branchPickerStatus("", null)).toBe("idle");
    expect(branchPickerStatus("work", null)).toBe("loading");
  });

  it("is ready for a list and failed for an unreadable reply", () => {
    expect(branchPickerStatus("work", list)).toBe("ready");
    expect(
      branchPickerStatus("work", { ok: false, failure: { code: "command_refused", detail: "" } }),
    ).toBe("failed");
  });
});

describe("branchListMessage", () => {
  it.each([
    ["idle", "newSession.branchNoProject"],
    ["loading", "newSession.branchLoading"],
    ["failed", "newSession.branchUnavailable"],
  ] as const)("explains an empty list while the choices are %s", (status, message) => {
    expect(branchListMessage(status, "fix/st", 0)).toBe(message);
  });

  it("tells an empty project apart from a name that matches nothing", () => {
    expect(branchListMessage("ready", "  ", 0)).toBe("newSession.branchNone");
    expect(branchListMessage("ready", "fix/st", 0)).toBe("newSession.branchNoMatch");
  });

  it("says nothing above branches", () => {
    expect(branchListMessage("ready", "fix/st", 2)).toBeNull();
  });
});

describe("branchLoadDelay", () => {
  const known = ["acme/app"];

  it("loads a listed project at once and waits for the end of a typed one", () => {
    expect(branchLoadDelay("acme/app", known)).toBe(0);
    expect(branchLoadDelay("acme/ap", known)).toBeGreaterThan(0);
  });
});

describe("announcedBranchNaming", () => {
  const list = {
    project: "a",
    repo: "",
    current: "",
    default: "main",
    checkedOut: [],
    local: [],
    localTruncated: false,
  };

  it("is unknown while the branches load, then follows the daemon's list", () => {
    expect(announcedBranchNaming("loading", undefined)).toBeNull();
    expect(announcedBranchNaming("ready", { ...list, acceptsBranchName: true })).toBe(true);
    expect(announcedBranchNaming("ready", list)).toBe(false);
    expect(announcedBranchNaming("failed", undefined)).toBe(false);
  });
});
