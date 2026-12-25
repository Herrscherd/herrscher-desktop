import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PickedFiles, StagedFile } from "../bridge/commands";
import { Attachments, mostAttachments } from "./attachments.svelte";

const staging = vi.hoisted(() => ({ attachFiles: vi.fn(), discardFiles: vi.fn() }));

vi.mock("../bridge/commands", () => ({ commands: staging }));

function files(count: number, folder = "a"): StagedFile[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `${index}.log`,
    path: `/staged/${folder}/${index}.log`,
  }));
}

function picked(chosen: StagedFile[], refusals: PickedFiles["refusals"] = []): PickedFiles {
  return { files: chosen, refusals };
}

const tooMany = { code: "too_many", detail: "8" } as const;

let attachments: Attachments;

beforeEach(() => {
  staging.attachFiles.mockReset();
  staging.discardFiles.mockReset().mockResolvedValue(null);
  attachments = new Attachments();
});

describe("attachments of the message being written", () => {
  it("adds each pick to the files already attached, and tells the desktop how many there are", async () => {
    staging.attachFiles
      .mockResolvedValueOnce(picked(files(2, "a")))
      .mockResolvedValueOnce(picked(files(1, "b")));
    await attachments.choose();
    await attachments.choose();
    expect(attachments.files).toEqual([...files(2, "a"), ...files(1, "b")]);
    expect(attachments.refusals).toEqual([]);
    expect(staging.attachFiles.mock.calls).toEqual([[0], [2]]);
  });

  it("keeps the files that could be copied and names each one that could not", async () => {
    const refusals: PickedFiles["refusals"] = [
      { code: "too_large", detail: "film.pdf" },
      { code: "unreadable", detail: "perdu.log" },
    ];
    staging.attachFiles.mockResolvedValueOnce(picked(files(1), refusals));
    await attachments.choose();
    expect(attachments.files).toEqual(files(1));
    expect(attachments.refusals).toEqual(refusals);
  });

  it("keeps the most the daemon takes, says so once and drops the copies left out", () => {
    attachments.add(files(mostAttachments));
    expect(attachments.refusals).toEqual([]);
    expect(staging.discardFiles).not.toHaveBeenCalled();
    attachments.add(files(1, "b"));
    expect(attachments.files).toEqual(files(8));
    expect(attachments.refusals).toEqual([tooMany]);
    expect(staging.discardFiles.mock.calls).toEqual([[["/staged/b/0.log"]]]);
  });

  it("says once that there are too many when the desktop already said it", async () => {
    attachments.add(files(7));
    staging.attachFiles.mockImplementationOnce(async () => {
      attachments.add(files(1, "b"));
      return picked(files(1, "c"), [tooMany]);
    });
    await attachments.choose();
    expect(attachments.refusals).toEqual([tooMany]);
  });

  it("drops the copy of a file taken off, and the refusal with it", () => {
    attachments.add(files(9));
    staging.discardFiles.mockClear();
    attachments.remove("/staged/a/0.log");
    expect(attachments.files).toEqual(files(8).slice(1));
    expect(attachments.refusals).toEqual([]);
    expect(staging.discardFiles.mock.calls).toEqual([[["/staged/a/0.log"]]]);
  });

  it("drops every copy when the message is given up, and none once it is taken", () => {
    attachments.add(files(2));
    attachments.discard();
    expect(attachments.files).toEqual([]);
    expect(staging.discardFiles.mock.calls).toEqual([[["/staged/a/0.log", "/staged/a/1.log"]]]);
    attachments.add(files(1));
    attachments.take();
    attachments.discard();
    expect(staging.discardFiles).toHaveBeenCalledTimes(1);
  });

  it("keeps the files and shows nothing raw when the picker itself fails", async () => {
    attachments.add(files(1));
    staging.attachFiles.mockRejectedValueOnce(new Error("boom"));
    await attachments.choose();
    expect(attachments.files).toEqual(files(1));
    expect(attachments.refusals).toEqual([{ code: "unexpected", detail: "" }]);
    expect(attachments.choosing).toBe(false);
  });

  it("opens one picker at a time", async () => {
    let pick: (chosen: PickedFiles) => void = () => {};
    staging.attachFiles.mockReturnValueOnce(new Promise((resolve) => (pick = resolve)));
    const first = attachments.choose();
    await attachments.choose();
    expect(staging.attachFiles).toHaveBeenCalledTimes(1);
    pick(picked(files(1)));
    await first;
    expect(attachments.files).toEqual(files(1));
  });

  it("drops the copies a picker still open brings once the message is closed", async () => {
    let pick: (chosen: PickedFiles) => void = () => {};
    staging.attachFiles.mockReturnValueOnce(new Promise((resolve) => (pick = resolve)));
    const choosing = attachments.choose();
    attachments.close();
    pick(picked(files(1)));
    await choosing;
    expect(attachments.files).toEqual([]);
    expect(staging.discardFiles).toHaveBeenLastCalledWith(["/staged/a/0.log"]);
  });

  it("keeps the copies sent with the message and drops those picked while it left", () => {
    attachments.add(files(1));
    const sent = attachments.files;
    attachments.add(files(1, "b"));
    attachments.close(sent);
    expect(attachments.files).toEqual([]);
    expect(staging.discardFiles.mock.calls).toEqual([[["/staged/b/0.log"]]]);
  });

  it("puts files given back before those attached since", () => {
    attachments.add(files(2));
    const taken = attachments.take();
    expect(attachments.files).toEqual([]);
    attachments.add(files(1, "b"));
    attachments.giveBack(taken);
    expect(attachments.files).toEqual([...files(2), ...files(1, "b")]);
    expect(staging.discardFiles).not.toHaveBeenCalled();
  });

  it("asks for a text only when there are files to send with it", () => {
    attachments.needText();
    expect(attachments.refusals).toEqual([]);
    attachments.add(files(1));
    attachments.needText();
    expect(attachments.refusals).toEqual([{ code: "needs_text", detail: "" }]);
  });
});
