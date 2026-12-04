import type { Language } from "../i18n";

export function formatCost(language: Language, dollars: number): string {
  return new Intl.NumberFormat(language, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: dollars < 1 ? 3 : 2,
  }).format(dollars);
}

export function formatCount(language: Language, value: number): string {
  return new Intl.NumberFormat(language, { notation: "compact", maximumFractionDigits: 1 }).format(
    value,
  );
}
