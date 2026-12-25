import type { Language } from "../i18n";

const smallestShownDollars = 0.001;
const numberFormats = new Map<string, Intl.NumberFormat>();

function cachedNumberFormat(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}:${JSON.stringify(options)}`;
  let format = numberFormats.get(key);
  if (format === undefined) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, format);
  }
  return format;
}

export function formatDollars(language: Language, dollars: number): string {
  if (dollars !== 0 && Math.abs(dollars) < smallestShownDollars / 2) {
    const bound = dollarFormat(language, 0, 3).format(Math.sign(dollars) * smallestShownDollars);
    return dollars > 0 ? `<${bound}` : `>${bound}`;
  }
  if (Number.isInteger(dollars)) {
    return dollarFormat(language, 0, 0).format(dollars === 0 ? 0 : dollars);
  }
  return dollarFormat(language, 2, Math.abs(dollars) < 1 ? 3 : 2).format(dollars);
}

const dollarLocales: Record<Language, string> = { fr: "en", en: "en" };

function dollarFormat(
  language: Language,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
) {
  return cachedNumberFormat(dollarLocales[language], {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits,
    maximumFractionDigits,
  });
}

export function formatLocalDollars(language: Language, dollars: number): string {
  return cachedNumberFormat(language, {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
  }).format(dollars);
}

export type DollarAffix = { prefix: string } | { suffix: string };

export function dollarAffix(language: Language): DollarAffix {
  const parts = dollarFormat(language, 0, 0).formatToParts(1);
  const symbol = parts.find((part) => part.type === "currency")?.value ?? "$";
  return parts[0]?.type === "currency" ? { prefix: symbol } : { suffix: symbol };
}

export function formatAmountInput(language: Language, amount: number): string {
  return cachedNumberFormat(dollarLocales[language], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 20,
    useGrouping: false,
  }).format(amount);
}

const plainAmount = /^(?:\d+[.,]?\d*|[.,]\d+)$/;

export function parseAmountInput(typed: string): number | null {
  const amount = typed.trim();
  return plainAmount.test(amount) ? Number(amount.replace(",", ".")) : null;
}

export function parseCapInput(typed: string): number | null {
  return typed.trim() === "" ? 0 : parseAmountInput(typed);
}

const bytesPerGibibyte = 1024 ** 3;

export function formatMemoryFigure(language: Language, bytes: number): string {
  return cachedNumberFormat(language, { maximumFractionDigits: 0 }).format(
    bytes / bytesPerGibibyte,
  );
}

export function formatMemory(language: Language, bytes: number): string {
  return cachedNumberFormat(language, {
    style: "unit",
    unit: "gigabyte",
    unitDisplay: "short",
    maximumFractionDigits: 0,
  }).format(bytes / bytesPerGibibyte);
}

export function formatPercent(language: Language, percent: number): string {
  return cachedNumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(
    percent / 100,
  );
}

export function formatRatio(language: Language, ratio: number): string {
  return cachedNumberFormat(language, { maximumFractionDigits: 1 }).format(ratio);
}

export function formatSeconds(language: Language, milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) {
    return cachedNumberFormat(language, { style: "unit", unit: "second" }).format(seconds);
  }
  return cachedNumberFormat(language, { style: "unit", unit: "minute" }).format(
    Math.floor(seconds / 60),
  );
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

export function formatDateTime(language: Language, value: string | number): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  let format = dateTimeFormats.get(language);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
    dateTimeFormats.set(language, format);
  }
  return format.format(date);
}
