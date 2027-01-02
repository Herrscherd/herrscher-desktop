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

const dollarLocale = "en";

export const dollarSign = "$";

export interface DollarWriting {
  writtenIn?: Language;
  cents?: boolean;
}

export function formatDollars(
  dollars: number,
  { writtenIn = dollarLocale, cents = false }: DollarWriting = {},
): string {
  const figure = (least: number, most: number, amount: number) =>
    cachedNumberFormat(writtenIn, {
      style: "currency",
      currency: "USD",
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: least,
      maximumFractionDigits: most,
    }).format(amount);
  if (dollars !== 0 && Math.abs(dollars) < smallestShownDollars / 2) {
    const bound = figure(0, 3, Math.sign(dollars) * smallestShownDollars);
    return dollars > 0 ? `<${bound}` : `>${bound}`;
  }
  if (Number.isInteger(dollars) && !cents) {
    return figure(0, 0, dollars === 0 ? 0 : dollars);
  }
  return figure(2, Math.abs(dollars) < 1 ? 3 : 2, dollars);
}

export function formatAmountInput(amount: number): string {
  return cachedNumberFormat(dollarLocale, {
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

export const bytesPerGibibyte = 1024 ** 3;

export function formatMemoryFigure(language: Language, bytes: number): string {
  return cachedNumberFormat(language, { maximumFractionDigits: 0 }).format(
    bytes / bytesPerGibibyte,
  );
}

function formatGibibytes(language: Language, bytes: number, decimals: number): string {
  return cachedNumberFormat(language, {
    style: "unit",
    unit: "gigabyte",
    unitDisplay: "short",
    maximumFractionDigits: decimals,
  })
    .format(bytes / bytesPerGibibyte)
    .replace("\u202f", "\u00a0");
}

export function formatMemory(language: Language, bytes: number): string {
  return formatGibibytes(language, bytes, 0);
}

export function formatDiskSize(language: Language, bytes: number): string {
  return formatGibibytes(language, bytes, 1);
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
    return cachedNumberFormat(language, { style: "unit", unit: "second" })
      .format(seconds)
      .replaceAll("\u202f", "\u00a0");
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

const homeFolder = /^(?:\/home|\/Users)\/[^/]+(?=\/|$)/;

export function homePath(path: string): string {
  return path.replace(homeFolder, "~");
}

const elapsedScales = [
  { unit: "day", size: 86_400_000 },
  { unit: "hour", size: 3_600_000 },
  { unit: "minute", size: 60_000 },
] as const;

export function formatElapsed(language: Language, since: number, now: number): string {
  const elapsed = Math.max(0, now - since);
  const { unit, size } = elapsedScales.find((scale) => elapsed >= scale.size) ?? elapsedScales[2];
  return new Intl.RelativeTimeFormat(language, { style: "short" }).format(
    -Math.floor(elapsed / size),
    unit,
  );
}

export function capitalized(words: string): string {
  return words.charAt(0).toLocaleUpperCase() + words.slice(1);
}
