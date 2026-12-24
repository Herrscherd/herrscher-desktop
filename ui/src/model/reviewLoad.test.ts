import { describe, expect, it } from "vitest";
import type { Failure } from "../daemon";
import { sectionState } from "./daemonResource.svelte";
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
      failure: null,
    });
  });

  it("keeps the last value under a refresh failure when online", () => {
    expect(reviewLoadOf({ named: true, online: true, value: "review", failure: down })).toEqual({
      state: "ready",
      review: "review",
      failure: down,
    });
  });

  it("shows the failure when online with no value read", () => {
    expect(reviewLoadOf({ named: true, online: true, value: null, failure: down })).toEqual({
      state: "failed",
      failure: down,
    });
  });

  it("shows the failure before the offline state when offline with no value read", () => {
    expect(reviewLoadOf({ named: true, online: false, value: null, failure: down })).toEqual({
      state: "failed",
      failure: down,
    });
  });

  it("stays loading while online before any read", () => {
    expect(reviewLoadOf({ named: true, online: true, value: null, failure: null })).toEqual({
      state: "loading",
    });
  });

  it("stays loading until a session is selected", () => {
    expect(reviewLoadOf({ named: false, online: true, value: "review", failure: down })).toEqual({
      state: "loading",
    });
  });

  it("agrees with the section state of the other daemon views on every combination", () => {
    const states = {
      content: "ready",
      failure: "failed",
      offline: "offline",
      loading: "loading",
    } as const;
    for (const online of [true, false]) {
      for (const value of [null, "review"]) {
        for (const failure of [null, down]) {
          const shared = sectionState(online, value, failure);
          const load = reviewLoadOf({ named: true, online, value, failure });
          const expected = shared === "failure" && value !== null ? "ready" : states[shared];
          expect(load.state).toBe(expected);
        }
      }
    }
  });
});
