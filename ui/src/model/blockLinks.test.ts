import { describe, expect, it } from "vitest";
import { linkTarget } from "./blockLinks";
import { scopeOf } from "./blockRefs";

describe("linkTarget", () => {
  it("opens an https address", () => {
    expect(linkTarget("https://example.com/docs", scopeOf({}))).toBe("https://example.com/docs");
  });

  it("refuses an address that is not https", () => {
    expect(linkTarget("javascript:alert(1)", scopeOf({}))).toBeNull();
    expect(linkTarget("http://example.com", scopeOf({}))).toBeNull();
  });

  it("resolves a view param before it checks the address", () => {
    expect(linkTarget("$view.url", scopeOf({ url: "https://example.com/a" }))).toBe(
      "https://example.com/a",
    );
    expect(linkTarget("$view.url", scopeOf({}))).toBeNull();
  });

  it("refuses an address that carries credentials", () => {
    expect(linkTarget("https://user:pass@example.com", scopeOf({}))).toBeNull();
  });
});
