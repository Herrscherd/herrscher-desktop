import { describe, expect, it, vi } from "vitest";

const setZoom = vi.fn<(factor: number) => Promise<void>>();

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({ setZoom }),
}));

const { setWebviewZoom } = await import("./zoom");

describe("setWebviewZoom", () => {
  it("sends the level to the webview as a factor and reports it applied", async () => {
    setZoom.mockResolvedValueOnce(undefined);
    await expect(setWebviewZoom(125)).resolves.toBe(true);
    expect(setZoom).toHaveBeenLastCalledWith(1.25);
  });

  it("resolves to false when the webview refuses the zoom", async () => {
    setZoom.mockRejectedValueOnce(new Error("permission denied"));
    await expect(setWebviewZoom(150)).resolves.toBe(false);
  });
});
