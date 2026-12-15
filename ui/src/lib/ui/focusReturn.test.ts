import { describe, expect, it } from "vitest";
import { firstConnected } from "./focusReturn";

describe("firstConnected", () => {
  it("returns the first candidate still in the document", () => {
    const attached = { isConnected: true };
    expect(firstConnected([{ isConnected: false }, attached])).toBe(attached);
  });

  it("skips missing candidates", () => {
    const attached = { isConnected: true };
    expect(firstConnected([null, undefined, attached])).toBe(attached);
  });

  it("prefers the earlier candidate when several are still attached", () => {
    const first = { isConnected: true };
    expect(firstConnected([first, { isConnected: true }])).toBe(first);
  });

  it("returns nothing when no candidate is still in the document", () => {
    expect(firstConnected([{ isConnected: false }, null])).toBeUndefined();
  });
});
