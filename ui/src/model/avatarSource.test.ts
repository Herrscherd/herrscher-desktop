import { describe, expect, it } from "vitest";
import { avatarIsImage, bankAvatar, bankImageOf, pixelGridOf } from "./avatarSource";

const address = { family: "imagebank", bank: "studio" };

function pngOf(width: number, height: number): string {
  const head = Buffer.alloc(24);
  head.writeUInt32BE(width, 16);
  head.writeUInt32BE(height, 20);
  return `data:image/png;base64,${head.toString("base64")}`;
}

describe("the value of an avatar", () => {
  it.each(["rin.png", " Rin.PNG ", "rin.jpeg", "rin.webp"])("takes %j for an image", (avatar) => {
    expect(avatarIsImage(avatar)).toBe(true);
  });

  it.each(["", "R", "🦊", "rin.txt", "png"])("takes %j for a glyph", (avatar) => {
    expect(avatarIsImage(avatar)).toBe(false);
  });

  it("finds back the image a bank avatar names", () => {
    const avatar = bankAvatar(address, "c0ffee");
    expect(avatarIsImage(avatar)).toBe(true);
    expect(bankImageOf(avatar)).toEqual({ address, hash: "c0ffee" });
  });

  it("names no bank image when a part is missing", () => {
    expect(bankImageOf("imagebank:studio")).toBeNull();
    expect(bankImageOf("imagebank::c0ffee")).toBeNull();
  });
});

describe("pixelGridOf", () => {
  it("reads the larger side of a small image", () => {
    expect(pixelGridOf(pngOf(16, 16))).toBe(16);
    expect(pixelGridOf(pngOf(16, 64))).toBe(64);
  });

  it("does not call a photo pixel art", () => {
    expect(pixelGridOf(pngOf(65, 16))).toBeNull();
    expect(pixelGridOf(pngOf(16, 512))).toBeNull();
  });

  it("knows nothing of another format or of a cut file", () => {
    expect(pixelGridOf(pngOf(16, 16).replace("png", "gif"))).toBeNull();
    expect(pixelGridOf("data:image/png;base64,iVBORw0KGgo=")).toBeNull();
  });
});
