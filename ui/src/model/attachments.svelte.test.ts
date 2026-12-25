import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Attachments,
  attachmentsParam,
  mostAttachments,
  type StagedFile,
} from "./attachments.svelte";

const attachFiles = vi.hoisted(() => vi.fn());

vi.mock("../bridge/commands", () => ({ commands: { attachFiles } }));

function files(count: number, folder = "a"): StagedFile[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `${index}.log`,
    path: `/staged/${folder}/${index}.log`,
  }));
}

let attachments: Attachments;

beforeEach(() => {
  attachFiles.mockReset();
  attachments = new Attachments();
});

describe("attachments of the message being written", () => {
  it("adds each pick to the files already attached", async () => {
    attachFiles.mockResolvedValueOnce(files(1, "a")).mockResolvedValueOnce(files(1, "b"));
    await attachments.choose();
    await attachments.choose();
    expect(attachments.files).toEqual([...files(1, "a"), ...files(1, "b")]);
    expect(attachments.refusal).toBeNull();
  });

  it("keeps the most the daemon takes and says the rest was left out", () => {
    attachments.add(files(mostAttachments));
    expect(attachments.refusal).toBeNull();
    attachments.add(files(1, "b"));
    expect(attachments.files).toEqual(files(8));
    expect(attachments.refusal).toEqual({ code: "too_many", detail: "8" });
  });

  it("forgets the refusal once a file is taken off", () => {
    attachments.add(files(9));
    attachments.remove("/staged/a/0.log");
    expect(attachments.files).toEqual(files(8).slice(1));
    expect(attachments.refusal).toBeNull();
  });

  it("keeps the files and names the reason when the desktop refuses a pick", async () => {
    attachments.add(files(1));
    attachFiles.mockRejectedValueOnce({ code: "too_large", detail: "film.mp4" });
    await attachments.choose();
    expect(attachments.files).toEqual(files(1));
    expect(attachments.refusal).toEqual({ code: "too_large", detail: "film.mp4" });
    expect(attachments.choosing).toBe(false);
  });

  it("opens one picker at a time", async () => {
    let pick: (chosen: StagedFile[]) => void = () => {};
    attachFiles.mockReturnValueOnce(new Promise((resolve) => (pick = resolve)));
    const first = attachments.choose();
    await attachments.choose();
    expect(attachFiles).toHaveBeenCalledTimes(1);
    pick(files(1));
    await first;
    expect(attachments.files).toEqual(files(1));
  });

  it("does not attach a late pick to the next message", async () => {
    let pick: (chosen: StagedFile[]) => void = () => {};
    attachFiles.mockReturnValueOnce(new Promise((resolve) => (pick = resolve)));
    const choosing = attachments.choose();
    attachments.clear();
    pick(files(1));
    await choosing;
    expect(attachments.files).toEqual([]);
  });

  it("does not show a late refusal on the next message", async () => {
    let refuse: (reason: object) => void = () => {};
    attachFiles.mockReturnValueOnce(new Promise((_, reject) => (refuse = reject)));
    const choosing = attachments.choose();
    attachments.clear();
    refuse({ code: "unsupported", detail: "a.exe" });
    await choosing;
    expect(attachments.refusal).toBeNull();
  });
});

describe("attachments sent to the daemon", () => {
  it("lists the paths, and nothing at all without a file", () => {
    expect(attachmentsParam([])).toBeUndefined();
    expect(attachmentsParam(files(2))).toBe('["/staged/a/0.log","/staged/a/1.log"]');
  });
});
