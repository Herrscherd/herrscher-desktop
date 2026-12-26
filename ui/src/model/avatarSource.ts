import type { BankAddress } from "./galleryArgv";

export interface BankImage {
  address: BankAddress;
  hash: string;
}

const imageFile = /\.(?:png|jpe?g|gif|webp)$/i;
const bankImage = /^([^\s:]+):([^\s:]+):([^\s:]+)$/;
const pngHead = "data:image/png;base64,";
const pngWidthOffset = 16;
const pngHeadLength = 24;
const largestPixelArt = 64;

export function bankImageOf(avatar: string): BankImage | null {
  const parts = bankImage.exec(avatar.trim());
  if (parts === null) {
    return null;
  }
  const [, family = "", bank = "", hash = ""] = parts;
  return { address: { family, bank }, hash };
}

export function bankAvatar({ family, bank }: BankAddress, hash: string): string {
  return [family, bank, hash].join(":");
}

export function avatarIsImage(avatar: string): boolean {
  return imageFile.test(avatar.trim()) || bankImageOf(avatar) !== null;
}

function bigEndian(bytes: string, offset: number): number {
  return [0, 1, 2, 3].reduce((sum, index) => sum * 256 + bytes.charCodeAt(offset + index), 0);
}

export function pixelGridOf(image: string): number | null {
  if (!image.startsWith(pngHead)) {
    return null;
  }
  const encoded = image.slice(pngHead.length, pngHead.length + (pngHeadLength * 4) / 3);
  if (encoded.length < (pngHeadLength * 4) / 3) {
    return null;
  }
  const bytes = atob(encoded);
  const side = Math.max(bigEndian(bytes, pngWidthOffset), bigEndian(bytes, pngWidthOffset + 4));
  return side <= largestPixelArt ? side : null;
}
