import { getContext, setContext } from "svelte";
import type { Registry } from "./registry.svelte";

const brandRegistryKey = Symbol();

export function provideBrandRegistry(registry: Registry): void {
  setContext(brandRegistryKey, registry);
}

export function brandRegistry(): Registry | null {
  return getContext<Registry | undefined>(brandRegistryKey) ?? null;
}
