import { describe, expect, it } from "vitest";
import {
  barHeight,
  type DailySpend,
  hoursSince,
  isSpendless,
  lastBuckets,
  parseDailySpend,
  peakBucket,
  type SpendBucket,
  spendLines,
  spendOfLocalDay,
  spendSince,
  spendTrendPercent,
  startOfLocalDay,
  vendorTotals,
} from "./spend";

const spendless: DailySpend = { cost: 0, previousCost: null, buckets: [], accounts: [], gaps: [] };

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
    expect(isSpendless({ ...spendless, buckets: [{ startsAt: 0, cost: 0, vendor: null }] })).toBe(
      false,
    );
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
    expect(spend?.buckets[2]).toEqual({
      startsAt: Date.parse("2026-12-12T09:00:00Z"),
      cost: 2,
      vendor: null,
    });
    expect(spend?.accounts[1]).toEqual({ vendor: "claude", account: "work", cost: 1.92 });
  });

  it("reads the previous period and the main vendor of a bucket when the daemon serves them", () => {
    const spend = parseDailySpend(
      JSON.stringify({
        spend: {
          cost: 1,
          previousCost: 2.5,
          buckets: [{ start: "2026-12-12T09:00:00Z", cost: 1, vendor: "claude" }],
        },
      }),
    );
    expect(spend?.previousCost).toBe(2.5);
    expect(spend?.buckets[0]?.vendor).toBe("claude");
  });

  it("keeps an empty series when the daemon sends no buckets", () => {
    const spend = parseDailySpend(JSON.stringify({ spend: { cost: 0 } }));
    expect(spend).toEqual({ cost: 0, previousCost: null, buckets: [], accounts: [], gaps: [] });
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
    expect(spend?.buckets).toEqual([
      { startsAt: Date.parse("2026-12-12T10:00:00Z"), cost: 1, vendor: null },
    ]);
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

describe("spendLines", () => {
  const accounts = [
    { vendor: "claude", account: "Personnel", cost: 6 },
    { vendor: "claude", account: "Studio", cost: 3 },
    { vendor: "codex", account: "plus", cost: 3 },
    { vendor: "grok", account: "", cost: 1 },
    { vendor: "cursor", account: "", cost: 0.25 },
    { vendor: "antigravity", account: "", cost: 0.5 },
  ];
  const shown = (limit: number) =>
    spendLines(accounts, limit).map(({ vendors, cost }) => ({ vendors, cost }));

  it("gathers the smallest vendors on the last line, without losing their cost", () => {
    expect(shown(4)).toEqual([
      { vendors: ["claude"], cost: 9 },
      { vendors: ["codex"], cost: 3 },
      { vendors: ["grok"], cost: 1 },
      { vendors: ["antigravity", "cursor"], cost: 0.75 },
    ]);
  });

  it("keeps one line a vendor while they all fit", () => {
    expect(shown(5).map((line) => line.vendors)).toEqual([
      ["claude"],
      ["codex"],
      ["grok"],
      ["antigravity"],
      ["cursor"],
    ]);
  });
});

describe("spendTrendPercent", () => {
  it.each([
    [13.46, 11.41, 18],
    [5, 10, -50],
    [5, 0, null],
    [5, null, null],
  ])("compares %d with the previous %s", (cost, previousCost, percent) => {
    expect(spendTrendPercent({ ...spendless, cost, previousCost })).toBe(percent);
  });
});

describe("peakBucket and hoursSince", () => {
  const bucket = (hour: number, cost: number): SpendBucket => ({
    startsAt: Date.UTC(2026, 11, 12, hour),
    cost,
    vendor: null,
  });

  it("finds the costliest bucket, and none when nothing was spent", () => {
    expect(peakBucket([bucket(6, 1), bucket(7, 3), bucket(8, 2)])).toEqual(bucket(7, 3));
    expect(peakBucket([bucket(6, 0)])).toBeNull();
  });

  it("counts the hours the drawn buckets cover", () => {
    expect(hoursSince([bucket(6, 1), bucket(7, 3)], Date.UTC(2026, 11, 12, 14, 8))).toBe(8);
    expect(hoursSince([], Date.UTC(2026, 11, 12, 14))).toBe(0);
  });
});

describe("vendorTotals", () => {
  it("sums the accounts of each vendor and sorts the biggest spender first", () => {
    const spend = parseDailySpend(usage);
    const totals = vendorTotals(spend?.accounts ?? []);
    expect(totals.map(({ vendor, accounts }) => ({ vendor, accounts: accounts.length }))).toEqual([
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
    const buckets = Array.from({ length: 25 }, (_, hour) => ({
      startsAt: hour,
      cost: hour,
      vendor: null,
    }));
    const recent = lastBuckets(buckets, 8);
    expect(recent).toHaveLength(8);
    expect(recent[0]?.startsAt).toBe(17);
    expect(recent[7]?.startsAt).toBe(24);
  });

  it("returns every bucket when there are fewer than asked", () => {
    expect(lastBuckets([{ startsAt: 1, cost: 1, vendor: null }], 8)).toHaveLength(1);
  });
});

describe("barHeight", () => {
  it("scales a bucket against the peak hour and stays at zero on a silent day", () => {
    const buckets = [
      { startsAt: 1, cost: 2, vendor: null },
      { startsAt: 2, cost: 1, vendor: null },
    ];
    expect(barHeight(1, buckets)).toBe(0.5);
    expect(barHeight(2, buckets)).toBe(1);
    expect(barHeight(0, [{ startsAt: 1, cost: 0, vendor: null }])).toBe(0);
  });
});

describe("spendSince", () => {
  const buckets = [
    { startsAt: Date.parse("2026-12-11T23:00:00Z"), cost: 4, vendor: null },
    { startsAt: Date.parse("2026-12-12T00:00:00Z"), cost: 1.5, vendor: null },
    { startsAt: Date.parse("2026-12-12T09:00:00Z"), cost: 2, vendor: null },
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
      { startsAt: Date.parse("2026-12-11T22:30:00Z"), cost: 4, vendor: null },
      { startsAt: Date.parse("2026-12-11T23:30:00Z"), cost: 1.5, vendor: null },
      { startsAt: Date.parse("2026-12-12T00:30:00Z"), cost: 2, vendor: null },
    ];
    expect(spendOfLocalDay(buckets, now)).toBe(7.5);
  });

  it("counts a daily bucket that began the day before and runs past the instant", () => {
    const buckets = [
      { startsAt: Date.parse("2026-12-11T00:00:00Z"), cost: 5, vendor: null },
      { startsAt: Date.parse("2026-12-12T00:00:00Z"), cost: 2, vendor: null },
    ];
    expect(spendSince(buckets, Date.parse("2026-12-11T12:00:00Z"))).toBe(7);
  });

  it("reports no total when the daemon sent no buckets", () => {
    expect(spendOfLocalDay([], now)).toBeNull();
  });
});
