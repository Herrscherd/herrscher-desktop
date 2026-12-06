import type { Language } from "../i18n";

export function formatDollars(dollars: number): string {
  const fractionDigits = dollarFractionDigits(dollars);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(dollars);
}

function dollarFractionDigits(dollars: number): number {
  if (Number.isInteger(dollars)) {
    return 0;
  }
  return Math.abs(dollars) < 1 ? 3 : 2;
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
