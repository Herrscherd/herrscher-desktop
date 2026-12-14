import { describe, expect, it } from "vitest";
import { openableLink } from "./links";

describe("openableLink", () => {
  it("returns an absolute https URL", () => {
    expect(openableLink("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
  });

  it("refuses plain http", () => {
    expect(openableLink("http://example.com")).toBeNull();
  });

  it("refuses script and data URLs", () => {
    expect(openableLink("javascript:alert(1)")).toBeNull();
    expect(openableLink("data:text/html,<p>x</p>")).toBeNull();
  });

  it("refuses a relative reference", () => {
    expect(openableLink("/sessions/1")).toBeNull();
    expect(openableLink("sessions")).toBeNull();
  });

  it("refuses a URL that carries credentials", () => {
    expect(openableLink("https://user:secret@example.com")).toBeNull();
    expect(openableLink("https://user@example.com")).toBeNull();
  });

  it("refuses an empty string and anything that is not a string", () => {
    expect(openableLink("")).toBeNull();
    expect(openableLink(undefined)).toBeNull();
    expect(openableLink(42)).toBeNull();
    expect(openableLink({ href: "https://example.com" })).toBeNull();
  });
});
