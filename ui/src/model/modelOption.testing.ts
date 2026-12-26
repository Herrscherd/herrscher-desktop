import type { CatalogModel, ModelOption } from "./models";

type ModelOptionFields = Pick<ModelOption, "id" | "vendor"> & Partial<ModelOption>;

export function modelOption(fields: ModelOptionFields): ModelOption {
  return { label: fields.id, gateway: false, efforts: [], contextWindow: 0, ...fields };
}

export function catalogModel(fields: ModelOptionFields & Partial<CatalogModel>): CatalogModel {
  return { hiddenBy: null, isDefault: false, ...modelOption(fields) };
}
