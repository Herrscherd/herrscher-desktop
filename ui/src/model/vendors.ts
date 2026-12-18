import type { MessageKey, Translate } from "../i18n";

export const vendorDeclarations = {
  claude: { label: "vendors.claude" },
  codex: { label: "vendors.codex" },
  gemini: { label: "vendors.gemini" },
  antigravity: { label: "vendors.antigravity" },
} as const satisfies Record<string, { label: MessageKey }>;

export type VendorId = keyof typeof vendorDeclarations;

const productDeclarations: Partial<Record<VendorId, MessageKey>> = {
  claude: "vendors.claudeProduct",
};

export const vendorHealthGroup = "backends" as const;

export function isVendorId(name: string): name is VendorId {
  return Object.hasOwn(vendorDeclarations, name);
}

export function vendorLabel(name: string, translate: Translate): string {
  return isVendorId(name) ? translate(vendorDeclarations[name].label) : name;
}

export function vendorProductLabel(name: string, translate: Translate): string {
  if (!isVendorId(name)) {
    return name;
  }
  const product = productDeclarations[name];
  return product === undefined ? translate(vendorDeclarations[name].label) : translate(product);
}
