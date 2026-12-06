import { decodeJson, isRow, text } from "./wire";

export interface ModelOption {
  id: string;
  label: string;
  vendor: string;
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
    models.push({ id, vendor, label: text(row, "label") || id });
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
