import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { bareStudio } from "./agentStudio";
import { AvatarImages } from "./avatarImages.svelte";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (original) => ({
  ...(await original<typeof import("../daemon")>()),
  ...daemon,
}));

const image = (data: string): CommandOutcome => ({
  ok: true,
  reply: {
    kind: "done",
    text: JSON.stringify({ format: "png", data }),
    notice: null,
    output: null,
  },
});

const lost: CommandOutcome = { ok: false, failure: { code: "daemon_unreachable", detail: "" } };
const studio = { ...bareStudio, announced: new Set(["content"] as const) };
const cropped = { zoom: 115, turn: 0, x: 0, y: 0 };
const settled = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("AvatarImages", () => {
  it("fetches an image once however many places show it", async () => {
    daemon.runCommand.mockResolvedValue(image("AAAA"));
    const images = new AvatarImages("fr", () => studio);
    images.want("rin.png", null);
    images.want("rin.png", { zoom: 100, turn: 0, x: 0, y: 0 });
    await settled();
    images.want("rin.png", null);
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
    expect(images.imageOf("rin.png", null)).toBe("data:image/png;base64,AAAA");
  });

  it("shows the whole image until the cropped one arrives", async () => {
    daemon.runCommand.mockResolvedValueOnce(image("AAAA"));
    const images = new AvatarImages("fr", () => studio);
    images.want("rin.png", null);
    await settled();
    expect(images.imageOf("rin.png", cropped)).toBe("data:image/png;base64,AAAA");
    daemon.runCommand.mockResolvedValueOnce(image("BBBB"));
    images.want("rin.png", cropped);
    await settled();
    expect(images.imageOf("rin.png", cropped)).toBe("data:image/png;base64,BBBB");
  });

  it("asks again after a failure", async () => {
    daemon.runCommand.mockResolvedValueOnce(lost).mockResolvedValueOnce(image("AAAA"));
    const images = new AvatarImages("fr", () => studio);
    images.want("rin.png", null);
    await settled();
    expect(images.imageOf("rin.png", null)).toBeNull();
    images.want("rin.png", null);
    await settled();
    expect(images.imageOf("rin.png", null)).toBe("data:image/png;base64,AAAA");
  });

  it("asks nothing for a glyph", () => {
    new AvatarImages("fr", () => studio).want("🦊", null);
    expect(daemon.runCommand).not.toHaveBeenCalled();
  });
});
