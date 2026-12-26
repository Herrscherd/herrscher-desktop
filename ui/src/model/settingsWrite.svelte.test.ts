import { describe, expect, it, vi } from "vitest";
import { SettingsWrite } from "./settingsWrite.svelte";

const refusal = { code: "command_refused", detail: "no" } as const;

describe("SettingsWrite", () => {
  it("reads the page again after a write the daemon accepted", async () => {
    const reload = vi.fn(async () => undefined);
    const write = new SettingsWrite(reload);
    expect(await write.run("one", async () => null)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(write.busy).toBeNull();
  });

  it("keeps the refusal and does not read again", async () => {
    const reload = vi.fn(async () => undefined);
    const write = new SettingsWrite(reload);
    expect(await write.run("one", async () => refusal)).toBe(false);
    expect(write.failure).toEqual(refusal);
    expect(reload).not.toHaveBeenCalled();
  });

  it("runs a second write once the first is over", async () => {
    let finish: (value: null) => void = () => undefined;
    const write = new SettingsWrite(async () => undefined);
    const first = write.run("one", () => new Promise((resolve) => (finish = resolve)));
    const secondCall = vi.fn(async () => null);
    const second = write.run("two", secondCall);
    expect(write.busy).toBe("one");
    expect(secondCall).not.toHaveBeenCalled();
    finish(null);
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(secondCall).toHaveBeenCalledOnce();
    expect(write.busy).toBeNull();
  });

  it("keeps the first refusal when the write queued behind it succeeds", async () => {
    const write = new SettingsWrite(async () => undefined);
    const first = write.run("one", async () => refusal);
    const second = write.run("two", async () => null);
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(write.failure).toEqual(refusal);
  });
});
