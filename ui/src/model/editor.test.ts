import { expect, it, vi } from "vitest";
import { editableFolder, openInEditor } from "./editor";

const openCommand = vi.hoisted(() => vi.fn());

vi.mock("../bridge/commands", () => ({ commands: { openInEditor: openCommand } }));

it("offers a folder only for a session of this machine that has one", () => {
  expect(editableFolder({ host: "", worktree: "/w/fix-auth" })).toBe("/w/fix-auth");
  expect(editableFolder({ host: "vps", worktree: "/w/fix-auth" })).toBeNull();
  expect(editableFolder({ host: "", worktree: "" })).toBeNull();
});

it("opens the folder without a word when the editor starts", async () => {
  openCommand.mockResolvedValueOnce(null);
  expect(await openInEditor("/w/fix-auth")).toBeNull();
  expect(openCommand).toHaveBeenCalledWith("/w/fix-auth");
});

it("keeps the reason of the desktop, and calls a failed launch one it does not know", async () => {
  openCommand.mockRejectedValueOnce({ code: "none_installed", detail: "code, zed" });
  expect(await openInEditor("/w")).toEqual({ code: "none_installed", detail: "code, zed" });
  openCommand.mockRejectedValueOnce(new Error("boom"));
  expect(await openInEditor("/w")).toEqual({ code: "launch", detail: "Error: boom" });
});
