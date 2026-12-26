import type { Translate } from "../i18n";
import type { ReviewThread } from "./reviewThreads";

export interface Reviewer {
  author: string;
  byAgent: boolean;
  remarks: number;
  latest: string;
}

export type Age = { unit: "now" } | { unit: "minutes" | "hours" | "days"; count: number };

const minuteMilliseconds = 60_000;
const hourMinutes = 60;
const dayHours = 24;

function timeOf(value: string): number {
  return Date.parse(value);
}

export function reviewersOf(threads: ReviewThread[]): Reviewer[] {
  const byAuthor = new Map<string, Reviewer>();
  for (const thread of threads) {
    const opener = thread.comments[0];
    if (opener === undefined || opener.author === "") {
      continue;
    }
    const known = byAuthor.get(opener.author);
    if (known === undefined) {
      byAuthor.set(opener.author, {
        author: opener.author,
        byAgent: opener.byReviewer,
        remarks: 1,
        latest: opener.createdAt,
      });
      continue;
    }
    known.remarks += 1;
    if (timeOf(opener.createdAt) > timeOf(known.latest)) {
      known.latest = opener.createdAt;
    }
  }
  return [...byAuthor.values()].sort(
    (a, b) => b.remarks - a.remarks || a.author.localeCompare(b.author),
  );
}

export function ageOf(now: number, createdAt: string): Age | null {
  const posted = timeOf(createdAt);
  if (Number.isNaN(posted)) {
    return null;
  }
  const minutes = Math.floor(Math.max(0, now - posted) / minuteMilliseconds);
  if (minutes < 1) {
    return { unit: "now" };
  }
  if (minutes < hourMinutes) {
    return { unit: "minutes", count: minutes };
  }
  const hours = Math.floor(minutes / hourMinutes);
  if (hours < dayHours) {
    return { unit: "hours", count: hours };
  }
  return { unit: "days", count: Math.floor(hours / dayHours) };
}

export function ageText(now: number, createdAt: string, t: Translate): string {
  const age = ageOf(now, createdAt);
  if (age === null) {
    return "";
  }
  return age.unit === "now"
    ? t("review.age.now")
    : t(`review.age.${age.unit}`, { count: age.count });
}
