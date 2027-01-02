import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { runningForText } from "./turnClock";

const t = translator("fr");

describe("runningForText", () => {
  it("counts from the start the daemon announced, on the daemon clock", () => {
    expect(runningForText({ turnStartedAt: 1_000 }, 193_000, t)).toBe("En cours, 3 min 12");
  });

  it("never shows a negative duration when the clocks disagree", () => {
    expect(runningForText({ turnStartedAt: 5_000 }, 1_000, t)).toBe("En cours, 0 s");
  });

  it("says nothing when the start or the daemon clock is unknown", () => {
    expect(runningForText({}, 1_000, t)).toBeNull();
    expect(runningForText({ turnStartedAt: 5_000 }, null, t)).toBeNull();
  });
});
