import { expect, it, vi } from "vitest";
import { imageFiles } from "./imageFiles";

const imageFilesCommand = vi.hoisted(() => vi.fn());

vi.mock("../bridge/commands", () => ({ commands: { imageFiles: imageFilesCommand } }));

it.each(["not_absolute", "unreadable", "empty", "too_many", "not_unicode"])(
  "keeps the reason %s of the desktop",
  async (code) => {
    imageFilesCommand.mockRejectedValueOnce({ code, detail: "/lot" });
    expect(await imageFiles("/lot")).toEqual({ ok: false, code, detail: "/lot" });
  },
);

it("shows nothing raw for a reason it does not know", async () => {
  imageFilesCommand.mockRejectedValueOnce({ code: "melted", detail: "/lot" });
  expect(await imageFiles("/lot")).toEqual({ ok: false, code: "unexpected", detail: "" });
});
