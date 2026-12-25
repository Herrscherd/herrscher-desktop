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

export function decodeRows<T>(json: string, parse: (row: Row) => T | null): T[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const rows: T[] = [];
  for (const item of decoded) {
    const row = isRow(item) ? parse(item) : null;
    if (row === null) {
      return null;
    }
    rows.push(row);
  }
  return rows;
}
