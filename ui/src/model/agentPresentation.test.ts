import { describe, expect, it } from "vitest";
import { brandOf } from "./agentPresentation";

describe("brandOf", () => {
  it("maps each backend to its mark", () => {
    expect(brandOf("claude")).toBe("claude");
    expect(brandOf("grok")).toBe("grok");
    expect(brandOf("codex")).toBe("openai");
  });

  it("has no mark for an unknown backend", () => {
    expect(brandOf("cedar")).toBeNull();
  });
});
