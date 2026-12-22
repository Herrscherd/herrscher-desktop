import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { entryDescription } from "./galleryText";

describe("the description of an image read aloud", () => {
  it.each([
    ["keep", "nuit.png, gardée"],
    ["maybe", "nuit.png, peut-être"],
    ["reject", "nuit.png, rejetée"],
    ["unreviewed", "nuit.png, à trier"],
  ] as const)("says in the singular that one image is judged %s", (verdict, description) => {
    expect(entryDescription("nuit.png", verdict, 0, translator("fr"))).toBe(description);
  });
});
