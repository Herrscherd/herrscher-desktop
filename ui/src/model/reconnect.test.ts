import { describe, expect, it } from "vitest";
import { followRetryDelay, retriesAutomatically, retryDelay } from "./reconnect";

describe("retryDelay", () => {
  it("doubles after each failed attempt", () => {
    expect([0, 1, 2, 3].map(retryDelay)).toEqual([2000, 4000, 8000, 16000]);
  });

  it("stops growing at thirty seconds", () => {
    expect(retryDelay(4)).toBe(30000);
    expect(retryDelay(40)).toBe(30000);
  });

  it("treats a nonsense attempt as the first one", () => {
    expect(retryDelay(-3)).toBe(2000);
  });
});

describe("followRetryDelay", () => {
  const withoutJitter = () => 0;

  it("doubles from two seconds up to the sixty-second cap and stays there", () => {
    const waits = [0, 1, 2, 3, 4, 5, 6, 7].map((failures) =>
      followRetryDelay(failures, withoutJitter),
    );
    expect(waits).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
  });

  it("never drops back to two seconds however many failures pile up", () => {
    expect(followRetryDelay(1000, withoutJitter)).toBe(60000);
  });

  it("shortens each wait by at most a fifth", () => {
    expect(followRetryDelay(0, () => 0.999)).toBe(1600);
    expect(followRetryDelay(5, () => 0.5)).toBe(54000);
  });

  it("treats a nonsense failure count as the first one", () => {
    expect(followRetryDelay(-3, withoutJitter)).toBe(2000);
  });
});

describe("retriesAutomatically", () => {
  it("does not retry a daemon that speaks another protocol", () => {
    expect(retriesAutomatically("protocol_unsupported")).toBe(false);
    expect(retriesAutomatically("bridge_rejected")).toBe(false);
  });

  it("retries every other failure", () => {
    expect(retriesAutomatically("daemon_unreachable")).toBe(true);
    expect(retriesAutomatically("stream_ended")).toBe(true);
  });
});
