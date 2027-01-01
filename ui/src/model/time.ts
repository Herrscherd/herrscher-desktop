import type { Language, Translate } from "../i18n";

export type Elapsed =
  | { unit: "seconds"; count: number }
  | { unit: "minutes"; count: number }
  | { unit: "hours"; count: number }
  | { unit: "days"; count: number }
  | { unit: "yesterday" };

const secondMs = 1000;
const minuteMs = 60_000;
const hourMs = 60 * minuteMs;

export function startOfDay(instant: Date): number {
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate()).getTime();
}

const dayMs = 24 * hourMs;

export interface ClockReading {
  minutes: number;
  seconds: number;
}

export function clockReading(milliseconds: number): ClockReading {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

export function clockOfDay(instant: number, language: Language): string {
  return new Intl.DateTimeFormat(language, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(instant);
}

function daysBetween(instant: number, now: number): number {
  return Math.round((startOfDay(new Date(now)) - startOfDay(new Date(instant))) / dayMs);
}

export function dayClock(instant: number, now: number, language: Language, t: Translate): string {
  const days = daysBetween(instant, now);
  if (days === 0) {
    return clockOfDay(instant, language);
  }
  if (days === 1) {
    return t("time.yesterday");
  }
  return new Intl.DateTimeFormat(language, { day: "numeric", month: "short" }).format(instant);
}

export function datedClock(instant: number, now: number, language: Language, t: Translate): string {
  const time = clockOfDay(instant, language);
  const days = daysBetween(instant, now);
  if (days === 0) {
    return t("time.todayAt", { time });
  }
  if (days === 1) {
    return t("time.yesterdayAt", { time });
  }
  const date = new Intl.DateTimeFormat(language, { day: "numeric", month: "long" }).format(instant);
  return t("time.dateAt", { date, time });
}

export function shortDate(value: string, language: Language): string | null {
  const date = new Date(value);
  return value === "" || Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(language, { day: "numeric", month: "short" }).format(date);
}

export function stepClock(milliseconds: number): string {
  const { minutes, seconds } = clockReading(milliseconds);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function durationText(milliseconds: number, t: Translate): string {
  const { minutes, seconds } = clockReading(milliseconds);
  return minutes === 0
    ? t("turn.durationSeconds", { seconds })
    : t("turn.durationMinutes", { minutes, seconds: String(seconds).padStart(2, "0") });
}

function crossesDaylightChange(startedAt: number, now: number): boolean {
  return new Date(startedAt).getTimezoneOffset() !== new Date(now).getTimezoneOffset();
}

function wholeDaysBetween(startedAt: number, now: number, elapsed: number): number {
  const startDay = startOfDay(new Date(startedAt));
  const nowDay = startOfDay(new Date(now));
  const calendarDays = Math.round((nowDay - startDay) / dayMs);
  if (calendarDays < 1 || !crossesDaylightChange(startedAt, now)) {
    return calendarDays;
  }
  return Math.max(Math.round(elapsed / dayMs), Math.min(calendarDays, 2));
}

export function elapsedSince(startedAt: number, now: number): Elapsed {
  const elapsed = Math.max(0, now - startedAt);
  if (elapsed < minuteMs) {
    return { unit: "seconds", count: Math.floor(elapsed / secondMs) };
  }
  if (elapsed < hourMs) {
    return { unit: "minutes", count: Math.floor(elapsed / minuteMs) };
  }
  const days = wholeDaysBetween(startedAt, now, elapsed);
  if (days === 1) {
    return { unit: "yesterday" };
  }
  if (days > 1) {
    return { unit: "days", count: days };
  }
  return { unit: "hours", count: Math.floor(elapsed / hourMs) };
}

export function agoText(startedAt: number, now: number, t: Translate): string {
  const elapsed = elapsedSince(startedAt, now);
  return elapsed.unit === "yesterday"
    ? elapsedText(elapsed, t)
    : t("time.ago", { elapsed: elapsedText(elapsed, t) });
}

export function sinceText(startedAt: number, now: number, t: Translate): string {
  const elapsed = elapsedSince(startedAt, now);
  return elapsed.unit === "yesterday"
    ? t("time.sinceYesterday")
    : t("time.since", { elapsed: elapsedText(elapsed, t) });
}

export function elapsedText(elapsed: Elapsed, t: Translate): string {
  return elapsed.unit === "yesterday"
    ? t("time.yesterday")
    : t(`time.${elapsed.unit}`, { count: elapsed.count });
}
