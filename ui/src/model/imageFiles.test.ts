import { expect, it, vi } from "vitest";
import { imageFiles } from "./imageFiles";

const core = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => core);

it.each(["not_absolute", "unreadable", "empty", "too_many", "not_unicode"])(
  "keeps the reason %s of the desktop",
  async (code) => {
    core.invoke.mockRejectedValueOnce({ code, detail: "/lot" });
    expect(await imageFiles("/lot")).toEqual({ ok: false, code, detail: "/lot" });
  },
);

it("calls unreadable a reason it does not know", async () => {
  core.invoke.mockRejectedValueOnce({ code: "melted", detail: "/lot" });
  expect(await imageFiles("/lot")).toMatchObject({ ok: false, code: "unreadable" });
});
