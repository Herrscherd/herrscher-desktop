import type { Language } from "../i18n";
import { textOfValue } from "./blockRefs";
import type { BlockFormat } from "./blockTree";
import { formatDateTime } from "./format";

const byteScales = [
  { unit: "terabyte", size: 1e12 },
  { unit: "gigabyte", size: 1e9 },
  { unit: "megabyte", size: 1e6 },
  { unit: "kilobyte", size: 1e3 },
  { unit: "byte", size: 1 },
] as const;

const durationScales = [
  { unit: "hour", size: 3_600_000 },
  { unit: "minute", size: 60_000 },
  { unit: "second", size: 1000 },
  { unit: "millisecond", size: 1 },
] as const;

const relativeScales = [
  { unit: "day", size: 86_400_000 },
  { unit: "hour", size: 3_600_000 },
  { unit: "minute", size: 60_000 },
  { unit: "second", size: 1000 },
] as const;

export function formatValue(
  format: BlockFormat,
  value: unknown,
  language: Language,
  now: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  switch (format) {
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? new Intl.NumberFormat(language).format(value)
        : (textOfValue(value) ?? null);
    case "bytes":
      return typeof value === "number" && Number.isFinite(value)
        ? formatScaled(language, value, byteScales, "short")
        : (textOfValue(value) ?? null);
    case "duration":
      return typeof value === "number" && Number.isFinite(value)
        ? formatScaled(language, value, durationScales, "long")
        : (textOfValue(value) ?? null);
    case "time":
      return formatTime(language, value);
    case "relative":
      return formatRelative(language, value, now);
    default:
      return textOfValue(value) ?? JSON.stringify(value);
  }
}

function formatScaled(
  language: Language,
  amount: number,
  scales: readonly { unit: string; size: number }[],
  unitDisplay: "short" | "long",
): string {
  const scale = scales.find((candidate) => Math.abs(amount) >= candidate.size) ?? scales.at(-1);
  if (scale === undefined) {
    return String(amount);
  }
  return new Intl.NumberFormat(language, {
    style: "unit",
    unit: scale.unit,
    unitDisplay,
    maximumFractionDigits: 1,
  }).format(amount / scale.size);
}

function formatTime(language: Language, value: unknown): string | null {
  if (typeof value !== "number" && typeof value !== "string") {
    return null;
  }
  return formatDateTime(language, value);
}

function formatRelative(language: Language, value: unknown, now: number): string | null {
  if (typeof value !== "number" && typeof value !== "string") {
    return null;
  }
  const instant = typeof value === "number" ? value : Date.parse(value);
  if (Number.isNaN(instant)) {
    return String(value);
  }
  const difference = instant - now;
  const scale =
    relativeScales.find((candidate) => Math.abs(difference) >= candidate.size) ??
    relativeScales.at(-1);
  if (scale === undefined) {
    return String(value);
  }
  return new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(
    Math.round(difference / scale.size),
    scale.unit,
  );
}
