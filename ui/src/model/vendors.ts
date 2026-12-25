import { getContext, setContext } from "svelte";

export const vendorHealthGroup = "backends" as const;

export type VendorNames = (kind: string) => string;

const vendorNamesKey = Symbol();

export function provideVendorNames(names: VendorNames): void {
  setContext(vendorNamesKey, names);
}

export function vendorNames(): VendorNames {
  return getContext<VendorNames | undefined>(vendorNamesKey) ?? ((kind) => kind);
}
