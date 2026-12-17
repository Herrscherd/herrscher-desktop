import { describe, expect, it } from "vitest";
import { type MessageKey, translator } from "../i18n";
import { checkDurationText, checkLabel, checkLabelKey, checkMarkOf } from "./checkLabel";
import type { PullRequestCheck } from "./pr";

function check(overrides: Partial<PullRequestCheck>): PullRequestCheck {
  return {
    name: "ci",
    url: null,
    status: "completed",
    conclusion: "",
    durationSeconds: null,
    ...overrides,
  };
}

describe("checkDurationText", () => {
  const fr = translator("fr");

  it("writes the duration of a completed check in minutes and padded seconds", () => {
    expect(checkDurationText(check({ durationSeconds: 62 }), fr)).toBe("1 min 02");
  });

  it("writes a short duration in seconds only", () => {
    expect(checkDurationText(check({ durationSeconds: 38 }), translator("en"))).toBe("38 s");
  });

  it("writes nothing when the daemon gives no duration", () => {
    expect(checkDurationText(check({ durationSeconds: null }), fr)).toBeNull();
  });

  it.each(["in_progress", "queued"])(
    "writes nothing for a check that is %s, so its status label stays in place",
    (status) => {
      expect(checkDurationText(check({ status, durationSeconds: 62 }), fr)).toBeNull();
    },
  );
});

describe("checkLabel", () => {
  it.each([
    ["queued", "En file", "Queued"],
    ["in_progress", "En cours", "In progress"],
    ["completed", "Terminé", "Completed"],
  ])("gives the status %s the same label wherever it is read", (status, fr, en) => {
    const pending = check({ status, conclusion: "" });
    expect(checkLabel(pending, translator("fr"))).toBe(fr);
    expect(checkLabel(pending, translator("en"))).toBe(en);
  });

  it("prefers a known conclusion over the status", () => {
    const finished = check({ status: "completed", conclusion: "failure" });
    expect(checkLabelKey(finished)).toBe("review.conclusion.failure");
    expect(checkLabel(finished, translator("fr"))).toBe("Échec");
  });

  it("falls back to the unknown label when neither the status nor the conclusion is known", () => {
    const fr = translator("fr");
    const en = translator("en");
    expect(checkLabel(check({ status: "waiting", conclusion: "" }), fr)).toBe("Inconnu");
    expect(checkLabel(check({ status: "waiting", conclusion: "exploded" }), fr)).toBe("Inconnu");
    expect(checkLabel(check({ status: "waiting", conclusion: "" }), en)).toBe("Unknown");
    expect(checkLabel(check({ status: "waiting", conclusion: "exploded" }), en)).toBe("Unknown");
  });

  it("falls back to the status label when the conclusion is unknown", () => {
    const en = translator("en");
    const exploded = check({ status: "completed", conclusion: "exploded" });
    expect(checkLabel(exploded, en)).toBe("Completed");
  });

  it("only resolves keys that exist in both catalogs", () => {
    const statuses = ["queued", "in_progress", "completed"];
    const conclusions = [
      "success",
      "failure",
      "cancelled",
      "skipped",
      "neutral",
      "timed_out",
      "action_required",
      "other",
    ];
    const keys = [
      ...statuses.map((status) => checkLabelKey(check({ status, conclusion: "" }))),
      ...conclusions.map((conclusion) => checkLabelKey(check({ conclusion }))),
    ];
    for (const key of keys) {
      expect(key).not.toBeNull();
      expect(translator("fr")(key as MessageKey)).not.toBe(key);
      expect(translator("en")(key as MessageKey)).not.toBe(key);
    }
  });
});

describe("checkMarkOf", () => {
  it.each([
    [{ status: "completed", conclusion: "success" }, "passed"],
    [{ status: "in_progress", conclusion: "" }, "running"],
    [{ status: "queued", conclusion: "" }, "queued"],
    [{ status: "completed", conclusion: "failure" }, "failed"],
    [{ status: "completed", conclusion: "timed_out" }, "failed"],
    [{ status: "completed", conclusion: "skipped" }, "neutral"],
    [{ status: "completed", conclusion: "neutral" }, "neutral"],
    [{ status: "completed", conclusion: "other" }, "queued"],
    [{ status: "weird", conclusion: "" }, "queued"],
  ] as const)("marks %j as %s", (check, mark) => {
    expect(checkMarkOf(check)).toBe(mark);
  });
});
