import { family, flag } from "../verbs/declare";
import { oneOf } from "./health";
import { decodeJson, isRow, positiveNumber, type Row, text, textList } from "./wire";

const gatewayRoute = "gateway";

const modelRoles = ["subagents"] as const;
export type ModelRole = (typeof modelRoles)[number];

export interface ModelOption {
  id: string;
  label: string;
  vendor: string;
  gateway: boolean;
  contextWindow: number;
  efforts: string[];
  description?: string;
  role?: ModelRole;
}

export const modelHiders = ["vendor", "user"] as const;
export type ModelHider = (typeof modelHiders)[number];

export interface CatalogModel extends ModelOption {
  hiddenBy: ModelHider | null;
  isDefault: boolean;
}

export function parseModelList(json: string): ModelOption[] | null {
  const models = parseModelCatalog(json);
  return (
    models
      ?.filter((model) => model.hiddenBy === null)
      .map(({ hiddenBy, isDefault, ...model }) => model) ?? null
  );
}

export function parseModelCatalog(json: string): CatalogModel[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.models)) {
    return null;
  }
  const models: CatalogModel[] = [];
  for (const row of decoded.models) {
    if (!isRow(row)) {
      return null;
    }
    const id = text(row, "id");
    const vendor = text(row, "vendor");
    if (id === "" || vendor === "") {
      return null;
    }
    models.push({
      id,
      vendor,
      label: text(row, "label") || id,
      gateway: text(row, "route") === gatewayRoute,
      contextWindow: positiveNumber(row, "contextWindow"),
      efforts: textList(row, "efforts"),
      ...presentedOf(row),
      hiddenBy:
        row.hidden === true ? (oneOf(text(row, "hiddenBy"), modelHiders) ?? "vendor") : null,
      isDefault: row.default === true,
    });
  }
  return models;
}

function presentedOf(row: Row): Pick<ModelOption, "description" | "role"> {
  const description = text(row, "description");
  const role = oneOf(text(row, "role"), modelRoles);
  return {
    ...(description === "" ? {} : { description }),
    ...(role === null ? {} : { role }),
  };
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

const longContextTokens = 1_000_000;

export function longContextLabel(tokens: number): string {
  return tokens >= longContextTokens ? contextLabel(tokens) : "";
}

export function contextLabel(tokens: number): string {
  if (tokens <= 0) {
    return "";
  }
  if (tokens >= longContextTokens) {
    return `${roundOneDecimal(tokens / longContextTokens)}M`;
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

export const modelCatalogVerb = family("models").read("list", parseModelCatalog, {
  json: true,
  params: { all: flag() },
});
