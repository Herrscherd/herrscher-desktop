import { describe, expect, it } from "vitest";
import { toolDoneTone, toolVerb } from "./toolLook";

describe("toolVerb", () => {
  it("names a running shell step as launched", () => {
    expect(toolVerb("Bash", true)).toBe("tool.bashRunning");
  });

  it("names a finished shell step as executed", () => {
    expect(toolVerb("Bash", false)).toBe("tool.bash");
  });

  it("keeps the verb of the other tools while they run", () => {
    expect(toolVerb("Read", true)).toBe("tool.read");
  });
});

describe("toolDoneTone", () => {
  it("colours a finished read with the muted tone", () => {
    expect(toolDoneTone("Read")).toBe("mu");
  });

  it("falls back to the muted tone for an unknown tool", () => {
    expect(toolDoneTone("OutilInconnu")).toBe("mu");
  });

  it("colours a finished write with the sage tone", () => {
    expect(toolDoneTone("Write")).toBe("sage");
  });

  it("colours a finished edit with the sage tone", () => {
    expect(toolDoneTone("Edit")).toBe("sage");
  });
});
