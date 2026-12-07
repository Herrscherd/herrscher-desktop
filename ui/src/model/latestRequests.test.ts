import { describe, expect, it } from "vitest";
import { latestRequests } from "./latestRequests";

describe("latestRequests", () => {
  it("keeps only the most recent request current", () => {
    const start = latestRequests();
    const first = start();
    expect(first()).toBe(true);
    const second = start();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  it("does not let an older request claim the result once a newer one exists", () => {
    const start = latestRequests();
    const older = start();
    const newer = start();
    expect(older()).toBe(false);
    expect(newer()).toBe(true);
  });

  it("gives each tracker its own generations", () => {
    const startFirst = latestRequests();
    const startSecond = latestRequests();
    const request = startFirst();
    startSecond();
    expect(request()).toBe(true);
  });
});
