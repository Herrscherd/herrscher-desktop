import { usageRange } from "../verbs/families";
import { parseSpendReport, type SpendGap, spendGaps } from "./approvals";
import { decodeJson, isRow, type Row, text } from "./wire";

export interface SpendBucket {
  startsAt: number;
  cost: number;
}

export interface AccountSpend {
  vendor: string;
  account: string;
  cost: number;
}

export interface VendorSpend {
  vendor: string;
  accounts: number;
  cost: number;
}

export interface DailySpend {
  cost: number;
  buckets: SpendBucket[];
  accounts: AccountSpend[];
  gaps: SpendGap[];
}

function finiteOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseBucket(value: unknown): SpendBucket | null {
  if (!isRow(value)) {
    return null;
  }
  const startsAt = Date.parse(text(value, "start"));
  const cost = finiteOf(value.cost);
  return Number.isNaN(startsAt) || cost === null ? null : { startsAt, cost };
}

function parseAccount(value: unknown): AccountSpend | null {
  if (!isRow(value)) {
    return null;
  }
  const vendor = text(value, "vendor");
  const cost = finiteOf(value.cost);
  return vendor === "" || cost === null ? null : { vendor, account: text(value, "account"), cost };
}

function parseList<T>(value: unknown, parse: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map(parse).filter((item): item is T => item !== null);
}

export function parseDailySpend(json: string): DailySpend | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !isRow(decoded.spend)) {
    return null;
  }
  const spend: Row = decoded.spend;
  const cost = finiteOf(spend.cost);
  if (cost === null) {
    return null;
  }
  const report = parseSpendReport(json);
  return {
    cost,
    buckets: parseList(spend.buckets, parseBucket),
    accounts: parseList(spend.accounts, parseAccount),
    gaps: report === null ? [] : spendGaps(report),
  };
}

export function isSpendless(spend: DailySpend): boolean {
  return spend.cost === 0 && spend.gaps.length === 0 && spend.buckets.length === 0;
}

export function vendorTotals(accounts: readonly AccountSpend[]): VendorSpend[] {
  const byVendor = new Map<string, { accounts: number; cost: number }>();
  for (const account of accounts) {
    const total = byVendor.get(account.vendor) ?? { accounts: 0, cost: 0 };
    byVendor.set(account.vendor, { accounts: total.accounts + 1, cost: total.cost + account.cost });
  }
  return [...byVendor]
    .map(([vendor, total]) => ({ vendor, ...total }))
    .sort((left, right) => right.cost - left.cost || left.vendor.localeCompare(right.vendor));
}

export function lastBuckets(buckets: readonly SpendBucket[], count: number): SpendBucket[] {
  return buckets.slice(Math.max(0, buckets.length - count));
}

const HOURLY_BUCKET_MS = 60 * 60 * 1000;

function bucketStepOf(buckets: readonly SpendBucket[]): number {
  const [first, second] = buckets;
  return first !== undefined && second !== undefined
    ? second.startsAt - first.startsAt
    : HOURLY_BUCKET_MS;
}

export function spendSince(buckets: readonly SpendBucket[], since: number): number | null {
  if (buckets.length === 0) {
    return null;
  }
  const step = bucketStepOf(buckets);
  return buckets.reduce(
    (total, bucket) => (bucket.startsAt + step > since ? total + bucket.cost : total),
    0,
  );
}

export function startOfLocalDay(instant: number): number {
  const day = new Date(instant);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

export function spendOfLocalDay(buckets: readonly SpendBucket[], now: number): number | null {
  return spendSince(buckets, startOfLocalDay(now));
}

export function barHeight(cost: number, buckets: readonly SpendBucket[]): number {
  const peak = Math.max(0, ...buckets.map((bucket) => bucket.cost));
  return peak === 0 ? 0 : cost / peak;
}

export const dailySpendVerb = usageRange.read("", parseDailySpend);
