import { describe, expect, it } from "vitest";
import { conclusionKey } from "./checkConclusion";

describe("conclusionKey", () => {
  it.each([
    ["success", "review.conclusion.success"],
    ["failure", "review.conclusion.failure"],
    ["cancelled", "review.conclusion.cancelled"],
    ["skipped", "review.conclusion.skipped"],
    ["neutral", "review.conclusion.neutral"],
    ["timed_out", "review.conclusion.timed_out"],
    ["action_required", "review.conclusion.action_required"],
    ["stale", "review.conclusion.stale"],
    ["other", "review.conclusion.other"],
  ])("maps %s to its message key", (conclusion, key) => {
    expect(conclusionKey(conclusion)).toBe(key);
  });

  it.each(["", "startup_failure", "TIMED_OUT", "constructor", "__proto__"])(
    "falls back to the unknown key for %j",
    (conclusion) => {
      expect(conclusionKey(conclusion)).toBe("review.conclusion.unknown");
    },
  );
});
