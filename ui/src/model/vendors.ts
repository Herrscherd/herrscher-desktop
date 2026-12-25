import { getContext, setContext } from "svelte";

export const vendorHealthGroup = "backends" as const;

export type VendorNames = (kind: string) => string;

const vendorNamesKey = Symbol();
const shortVendorNamesKey = Symbol();

export function provideVendorNames(names: VendorNames, shortNames: VendorNames): void {
  setContext(vendorNamesKey, names);
  setContext(shortVendorNamesKey, shortNames);
}

export function vendorNames(): VendorNames {
  return getContext<VendorNames | undefined>(vendorNamesKey) ?? ((kind) => kind);
}

export function shortVendorNames(): VendorNames {
  return getContext<VendorNames | undefined>(shortVendorNamesKey) ?? ((kind) => kind);
}
