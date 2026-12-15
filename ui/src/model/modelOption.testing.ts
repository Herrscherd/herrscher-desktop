import type { ModelOption } from "./models";

type ModelOptionFields = Pick<ModelOption, "id" | "vendor"> & Partial<ModelOption>;

export function modelOption(fields: ModelOptionFields): ModelOption {
  return { label: fields.id, gateway: false, efforts: [], contextWindow: 0, ...fields };
}
