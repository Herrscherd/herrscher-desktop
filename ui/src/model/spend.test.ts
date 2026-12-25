import { describe, expect, it } from "vitest";
import {
  barHeight,
  type DailySpend,
  isSpendless,
  lastBuckets,
  parseDailySpend,
  spendOfLocalDay,
  spendSince,
  startOfLocalDay,
  vendorTotals,
} from "./spend";

const spendless: DailySpend = { cost: 0, buckets: [], accounts: [], gaps: [] };

describe("isSpendless", () => {
  it("holds for a day without cost, hour or unpriced session", () => {
    expect(isSpendless(spendless)).toBe(true);
  });

  it("does not hold once a total is known, even without hourly detail", () => {
    expect(isSpendless({ ...spendless, cost: 6.42 })).toBe(false);
  });

  it("does not hold while a session has no known price", () => {
    expect(
      isSpendless({
        ...spendless,
        gaps: [{ key: "approvals.spend.gap.pricesMissing", params: {} }],
      }),
    ).toBe(false);
  });

  it("does not hold while hours are there to draw", () => {
    expect(isSpendless({ ...spendless, buckets: [{ startsAt: 0, cost: 0 }] })).toBe(false);
  });
});

const usage = JSON.stringify({
  at: "2026-12-12T10:30:00Z",
  range: 1,
  spend: {
    cost: 13.46,
    sessions: 4,
    buckets: [
      { start: "2026-12-11T11:00:00Z", cost: 0 },
      { start: "2026-12-11T12:00:00Z", cost: 1.5 },
      { start: "2026-12-12T09:00:00Z", cost: 2 },
      { start: "2026-12-12T10:00:00Z", cost: 0.5 },
    ],
    accounts: [
      { vendor: "claude", account: "", cost: 7.2, tokens: 100 },
      { vendor: "claude", account: "work", cost: 1.92, tokens: 50 },
      { vendor: "codex", account: "plus", cost: 3.05, tokens: 40 },
      { vendor: "grok", account: "", cost: 1.29, tokens: 10 },
    ],
  },
});

describe("parseDailySpend", () => {
  it("reads the total, the hourly buckets and the accounts of the period", () => {
    const spend = parseDailySpend(usage);
    expect(spend?.cost).toBe(13.46);
    expect(spend?.buckets).toHaveLength(4);
    expect(spend?.buckets[2]).toEqual({ startsAt: Date.parse("2026-12-12T09:00:00Z"), cost: 2 });
    expect(spend?.accounts[1]).toEqual({ vendor: "claude", account: "work", cost: 1.92 });
  });

  it("keeps an empty series when the daemon sends no buckets", () => {
    const spend = parseDailySpend(JSON.stringify({ spend: { cost: 0 } }));
    expect(spend).toEqual({ cost: 0, buckets: [], accounts: [], gaps: [] });
  });

  it("drops a bucket whose start or cost is unreadable instead of rejecting the reply", () => {
    const spend = parseDailySpend(
      JSON.stringify({
        spend: {
          cost: 1,
          buckets: [
            { start: "nope", cost: 1 },
            { start: "2026-12-12T09:00:00Z", cost: "x" },
            { start: "2026-12-12T10:00:00Z", cost: 1 },
          ],
        },
      }),
    );
    expect(spend?.buckets).toEqual([{ startsAt: Date.parse("2026-12-12T10:00:00Z"), cost: 1 }]);
  });

  it("names the gaps the daemon reports, so a partial total is not read as complete", () => {
    const spend = parseDailySpend(
      JSON.stringify({ ledgerTruncated: true, pricesMissing: true, spend: { cost: 1 } }),
    );
    expect(spend?.gaps.map((gap) => gap.key)).toEqual([
      "approvals.spend.gap.ledgerTruncated",
      "approvals.spend.gap.pricesMissing",
    ]);
  });

  it("reports no gap when the daemon reports a complete total", () => {
    expect(parseDailySpend(JSON.stringify({ spend: { cost: 1 } }))?.gaps).toEqual([]);
  });

  it("drops an account whose cost is unreadable instead of counting it as zero", () => {
    const spend = parseDailySpend(
      JSON.stringify({
        spend: {
          cost: 1,
          accounts: [
            { vendor: "claude", account: "work", cost: "x" },
            { vendor: "codex", account: "plus", cost: 1 },
          ],
        },
      }),
    );
    expect(spend?.accounts).toEqual([{ vendor: "codex", account: "plus", cost: 1 }]);
  });

  it("rejects a reply without a total", () => {
    expect(parseDailySpend(JSON.stringify({ spend: { buckets: [] } }))).toBeNull();
  });
});

describe("vendorTotals", () => {
  it("sums the accounts of each vendor and sorts the biggest spender first", () => {
    const spend = parseDailySpend(usage);
    const totals = vendorTotals(spend?.accounts ?? []);
    expect(totals.map(({ vendor, accounts }) => ({ vendor, accounts }))).toEqual([
      { vendor: "claude", accounts: 2 },
      { vendor: "codex", accounts: 1 },
      { vendor: "grok", accounts: 1 },
    ]);
    expect(totals.map((total) => total.cost)).toEqual([
      expect.closeTo(9.12, 9),
      expect.closeTo(3.05, 9),
      expect.closeTo(1.29, 9),
    ]);
  });
});

describe("lastBuckets", () => {
  it("keeps the most recent hours, ending with the current one", () => {
    const buckets = Array.from({ length: 25 }, (_, hour) => ({ startsAt: hour, cost: hour }));
    const recent = lastBuckets(buckets, 8);
    expect(recent).toHaveLength(8);
    expect(recent[0]?.startsAt).toBe(17);
    expect(recent[7]?.startsAt).toBe(24);
  });

  it("returns every bucket when there are fewer than asked", () => {
    expect(lastBuckets([{ startsAt: 1, cost: 1 }], 8)).toHaveLength(1);
  });
});

describe("barHeight", () => {
  it("scales a bucket against the peak hour and stays at zero on a silent day", () => {
    const buckets = [
      { startsAt: 1, cost: 2 },
      { startsAt: 2, cost: 1 },
    ];
    expect(barHeight(1, buckets)).toBe(0.5);
    expect(barHeight(2, buckets)).toBe(1);
    expect(barHeight(0, [{ startsAt: 1, cost: 0 }])).toBe(0);
  });
});

describe("spendSince", () => {
  const buckets = [
    { startsAt: Date.parse("2026-12-11T23:00:00Z"), cost: 4 },
    { startsAt: Date.parse("2026-12-12T00:00:00Z"), cost: 1.5 },
    { startsAt: Date.parse("2026-12-12T09:00:00Z"), cost: 2 },
  ];

  it("sums the buckets from the given instant on", () => {
    expect(spendSince(buckets, Date.parse("2026-12-12T00:00:00Z"))).toBe(3.5);
  });

  it("keeps an hour that began before the instant when it runs past it", () => {
    expect(spendSince(buckets, Date.parse("2026-12-11T23:30:00Z"))).toBe(7.5);
  });

  it("counts nothing when every bucket ends before the instant", () => {
    expect(spendSince(buckets, Date.parse("2026-12-13T00:00:00Z"))).toBe(0);
  });

  it("reports no total when the daemon sent no buckets", () => {
    expect(spendSince([], 0)).toBeNull();
  });
});

describe("spendOfLocalDay", () => {
  const now = new Date(2026, 11, 12, 0, 30).getTime();

  it("runs on the Paris offset the suite is pinned to", () => {
    expect(new Date(2026, 11, 12).getTimezoneOffset()).toBe(-60);
  });

  it("starts the day at the local midnight, not at the UTC one", () => {
    expect(startOfLocalDay(now)).toBe(new Date(2026, 11, 12).getTime());
  });

  it("counts the hour that began before local midnight and runs past it", () => {
    const buckets = [
      { startsAt: Date.parse("2026-12-11T22:30:00Z"), cost: 4 },
      { startsAt: Date.parse("2026-12-11T23:30:00Z"), cost: 1.5 },
      { startsAt: Date.parse("2026-12-12T00:30:00Z"), cost: 2 },
    ];
    expect(spendOfLocalDay(buckets, now)).toBe(7.5);
  });

  it("counts a daily bucket that began the day before and runs past the instant", () => {
    const buckets = [
      { startsAt: Date.parse("2026-12-11T00:00:00Z"), cost: 5 },
      { startsAt: Date.parse("2026-12-12T00:00:00Z"), cost: 2 },
    ];
    expect(spendSince(buckets, Date.parse("2026-12-11T12:00:00Z"))).toBe(7);
  });

  it("reports no total when the daemon sent no buckets", () => {
    expect(spendOfLocalDay([], now)).toBeNull();
  });
});
