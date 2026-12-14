import { describe, expect, it } from "vitest";
import { engineBrand } from "./engineBrand";

describe("engineBrand", () => {
  it("recognises the provider behind a model name", () => {
    expect(engineBrand("grok-4")).toBe("grok");
    expect(engineBrand("Sonnet 5.5")).toBe("claude");
    expect(engineBrand("claude-opus-5-5")).toBe("claude");
    expect(engineBrand("gpt-5")).toBe("openai");
  });

  it("returns null for an unknown or empty model", () => {
    expect(engineBrand("")).toBeNull();
    expect(engineBrand("mistral-large")).toBeNull();
  });
});
