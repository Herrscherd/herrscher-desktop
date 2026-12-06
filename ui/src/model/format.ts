import type { Language } from "../i18n";

const smallestShownDollars = 0.001;

export function formatDollars(dollars: number): string {
  if (dollars > 0 && dollars < smallestShownDollars / 2) {
    return `<${dollarFormat(0, 3).format(smallestShownDollars)}`;
  }
  if (Number.isInteger(dollars)) {
    return dollarFormat(0, 0).format(dollars);
  }
  return dollarFormat(2, Math.abs(dollars) < 1 ? 3 : 2).format(dollars);
}

function dollarFormat(minimumFractionDigits: number, maximumFractionDigits: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits,
    maximumFractionDigits,
  });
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
