import type { Language } from "../i18n";

export function formatDollars(dollars: number): string {
  const fractionDigits = Number.isInteger(dollars) ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(dollars);
}

export function formatCount(language: Language, value: number): string {
  return new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: 1 }).format(
    value,
  );
}

export function formatSeconds(language: Language, milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) {
    return new Intl.NumberFormat(language, { style: "unit", unit: "second" }).format(seconds);
  }
  return new Intl.NumberFormat(language, { style: "unit", unit: "minute" }).format(
    Math.floor(seconds / 60),
  );
}
