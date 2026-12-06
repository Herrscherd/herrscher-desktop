import { decodeJson, isRow, positiveNumber, text } from "./wire";

export interface ModelOption {
  id: string;
  label: string;
  vendor: string;
  contextWindow: number;
}

export interface VendorGroup {
  vendor: string;
  models: ModelOption[];
}

export function parseModelList(json: string): ModelOption[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.models)) {
    return null;
  }
  const models: ModelOption[] = [];
  for (const row of decoded.models) {
    if (!isRow(row)) {
      return null;
    }
    const id = text(row, "id");
    const vendor = text(row, "vendor");
    if (id === "" || vendor === "") {
      return null;
    }
    if (row.hidden === true) {
      continue;
    }
    models.push({
      id,
      vendor,
      label: text(row, "label") || id,
      contextWindow: positiveNumber(row, "contextWindow"),
    });
  }
  return models;
}

export function groupByVendor(models: readonly ModelOption[]): VendorGroup[] {
  const groups = new Map<string, ModelOption[]>();
  for (const model of models) {
    const members = groups.get(model.vendor) ?? [];
    members.push(model);
    groups.set(model.vendor, members);
  }
  return [...groups].map(([vendor, members]) => ({ vendor, models: members }));
}

export function modelKey(model: ModelOption): string {
  return JSON.stringify([model.vendor, model.id]);
}

export function modelByKey(models: readonly ModelOption[], key: string): ModelOption | null {
  return models.find((model) => modelKey(model) === key) ?? null;
}

export function vendorsOf(models: readonly ModelOption[]): string[] {
  return [...new Set(models.map((model) => model.vendor))];
}

export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function filterModels(
  models: readonly ModelOption[],
  query: string,
  vendor: string,
): ModelOption[] {
  const needle = normalizeSearch(query.trim());
  return models.filter(
    (model) =>
      (vendor === "" || model.vendor === vendor) &&
      (needle === "" ||
        [model.label, model.id].some((field) => normalizeSearch(field).includes(needle))),
  );
}

export function contextLabel(tokens: number): string {
  if (tokens <= 0) {
    return "";
  }
  if (tokens >= 1_000_000) {
    return `${roundOneDecimal(tokens / 1_000_000)}M`;
  }
  if (tokens >= 1_000) {
    return `${roundOneDecimal(tokens / 1_000)}k`;
  }
  return String(tokens);
}

function roundOneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}
