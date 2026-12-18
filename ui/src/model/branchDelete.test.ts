import { describe, expect, it, vi } from "vitest";
import { translator } from "../i18n";
import { removeBranch } from "./branchDelete";

const argv = ["worktree", "delete-branch", "--project=herrscher", "--repo=r", "--branch=fix/x"];

describe("removeBranch", () => {
  it("runs the delete command and refreshes the list when the branch is deleted", async () => {
    const run = vi.fn(async () => null);
    const refresh = vi.fn();
    const notice = await removeBranch(argv, run, refresh);
    expect(run).toHaveBeenCalledWith(argv);
    expect(refresh).toHaveBeenCalledOnce();
    expect(notice).toBeNull();
  });

  it("refreshes the list and returns the failure when the deletion is refused", async () => {
    const refresh = vi.fn();
    const notice = await removeBranch(
      argv,
      async () => ({ code: "command_refused", detail: "non fusionnée" }),
      refresh,
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(notice).toEqual({ lead: "newSession.branchDeleteFailed", detail: "non fusionnée" });
  });

  it("names the failure with a localized lead in each language", async () => {
    const notice = await removeBranch(
      argv,
      async () => ({ code: "command_silent", detail: "" }),
      () => {},
    );
    expect(notice?.lead).toBe("newSession.branchDeleteFailed");
    expect(translator("fr")("newSession.branchDeleteFailed")).toBe("Branche non supprimée");
    expect(translator("en")("newSession.branchDeleteFailed")).toBe("Branch not deleted");
  });
});
