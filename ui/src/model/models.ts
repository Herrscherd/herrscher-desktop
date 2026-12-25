import { family } from "../verbs/declare";
import { decodeJson, isRow, positiveNumber, text, textList } from "./wire";

const gatewayRoute = "gateway";

export interface ModelOption {
  id: string;
  label: string;
  vendor: string;
  gateway: boolean;
  contextWindow: number;
  efforts: string[];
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
      gateway: text(row, "route") === gatewayRoute,
      contextWindow: positiveNumber(row, "contextWindow"),
      efforts: textList(row, "efforts"),
    });
  }
  return models;
}

export function modelKey(model: Pick<ModelOption, "vendor" | "id">): string {
  return JSON.stringify([model.vendor, model.id]);
}

export function modelByKey(models: readonly ModelOption[], key: string): ModelOption | null {
  return models.find((model) => modelKey(model) === key) ?? null;
}

export function modelLabelOf(models: readonly ModelOption[], vendor: string, id: string): string {
  return models.find((model) => model.vendor === vendor && model.id === id)?.label ?? id;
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

export const modelListVerb = family("models").read("list", parseModelList, { json: true });
