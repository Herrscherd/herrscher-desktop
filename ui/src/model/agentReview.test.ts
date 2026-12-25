import { describe, expect, it } from "vitest";
import { type AgentReview, agentReviewOf, standingOf } from "./agentReview";

const head = "43501bf516c56bea4fbdc1f4a85d19e855fe9e08";

function review(fields: Record<string, unknown>): AgentReview {
  const read = agentReviewOf({ agent: "Grok 4", state: "approved", commit: head, ...fields });
  if (read === null) {
    throw new Error("the review was not read");
  }
  return read;
}

describe("standingOf", () => {
  it("keeps the verdict of a review that covers the current head", () => {
    expect(standingOf(review({}), head)).toBe("approved");
    expect(standingOf(review({ state: "changes" }), head)).toBe("changes");
  });

  it("calls a review stale when the daemon says so or when it read another commit", () => {
    expect(standingOf(review({ stale: true }), head)).toBe("stale");
    expect(standingOf(review({ commit: "9e9c77d8f" }), head)).toBe("stale");
  });

  it("does not guess when the commit or the head is not known", () => {
    expect(standingOf(review({ commit: undefined }), head)).toBe("approved");
    expect(standingOf(review({}), null)).toBe("approved");
    expect(standingOf(review({}), "")).toBe("approved");
  });
});
