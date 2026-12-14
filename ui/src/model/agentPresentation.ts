import { type BrandMarkName, isBrandMarkName } from "../lib/ui/BrandMark.svelte";

export function brandOf(backend: string): BrandMarkName | null {
  const brand = backend === "codex" ? "openai" : backend;
  return isBrandMarkName(brand) ? brand : null;
}
