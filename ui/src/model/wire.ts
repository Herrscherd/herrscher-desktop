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

export function instant(row: Row, key: string): number | null {
  const milliseconds = Date.parse(text(row, key));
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
