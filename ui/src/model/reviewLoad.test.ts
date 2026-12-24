import { describe, expect, it } from "vitest";
import type { Failure } from "../daemon";
import { reviewLoadOf } from "./reviewLoad";

const down: Failure = { code: "daemon_unreachable", detail: "socket" };

describe("reviewLoadOf", () => {
  it("shows the offline state when offline with no value read", () => {
    expect(reviewLoadOf({ named: true, online: false, value: null, failure: null })).toEqual({
      state: "offline",
    });
  });

  it("keeps the last value when offline and does not fall back to offline", () => {
    expect(reviewLoadOf({ named: true, online: false, value: "review", failure: null })).toEqual({
      state: "ready",
      review: "review",
    });
  });

  it("shows the failure when online with no value read", () => {
    expect(reviewLoadOf({ named: true, online: true, value: null, failure: down })).toEqual({
      state: "failed",
      failure: down,
    });
  });

  it("stays loading while online before any read", () => {
    expect(reviewLoadOf({ named: true, online: true, value: null, failure: null })).toEqual({
      state: "loading",
    });
  });
});
