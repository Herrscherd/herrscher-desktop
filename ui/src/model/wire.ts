export type Row = Record<string, unknown>;

export function decodeJson(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

export function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function text(row: Row, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}

const zeroInstantPrefix = "0001-01-01T";

export function instant(row: Row, key: string): number | null {
  const value = text(row, key);
  if (value.startsWith(zeroInstantPrefix)) {
    return null;
  }
  const milliseconds = Date.parse(value);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

export function textList(row: Row, key: string): string[] {
  const value = row[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function positiveNumber(row: Row, key: string): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

export function optionalCount(row: Row, key: string): number | null {
  const value = row[key];
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

export function flagsOf(row: Row, key: string): Record<string, boolean> {
  const value = row[key];
  if (!isRow(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
    ),
  );
}
