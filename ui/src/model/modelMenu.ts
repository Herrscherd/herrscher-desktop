import type { HealthCheck, HealthSnapshot, HealthState, Notice, ProviderAccess } from "./health";
import { type ModelOption, vendorsOf } from "./models";
import type { AccountLimits } from "./providers";
import { vendorHealthGroup } from "./vendors";

export type ProviderNote =
  | { kind: "none" }
  | { kind: "trouble" }
  | { kind: "accounts"; count: number }
  | { kind: "access"; access: ProviderAccess }
  | { kind: "label"; label: string };

export interface ProviderEntry {
  name: string;
  note: ProviderNote;
  detail: Notice | null;
}

const troubledStates: readonly HealthState[] = ["degraded", "down"];

export function providerEntries(
  snapshot: HealthSnapshot | null,
  models: readonly ModelOption[],
  accounts: readonly AccountLimits[],
): ProviderEntry[] {
  const checks = (snapshot?.checks ?? []).filter(
    (check) => check.group === vendorHealthGroup && check.account === "",
  );
  const known = new Set(checks.map((check) => check.name));
  return [
    ...checks
      .filter((check) => check.state !== "off")
      .map((check) => ({
        name: check.name,
        note: checkedNote(check, accounts),
        detail: check.detail,
      })),
    ...vendorsOf(models)
      .filter((vendor) => !known.has(vendor))
      .map((vendor) => ({ name: vendor, note: accountsNote(vendor, accounts), detail: null })),
  ];
}

function checkedNote(check: HealthCheck, accounts: readonly AccountLimits[]): ProviderNote {
  if (troubledStates.includes(check.state)) {
    return { kind: "trouble" };
  }
  const note = accountsNote(check.name, accounts);
  if (note.kind !== "none") {
    return note;
  }
  if (check.access !== undefined) {
    return { kind: "access", access: check.access };
  }
  return check.maker === undefined ? { kind: "none" } : { kind: "label", label: check.maker };
}

function accountsNote(vendor: string, accounts: readonly AccountLimits[]): ProviderNote {
  const subscribed = accounts.filter(
    (entry) => entry.vendor === vendor && entry.account !== "" && entry.authMode !== "key",
  );
  if (subscribed.length > 1) {
    return { kind: "accounts", count: subscribed.length };
  }
  const plan = subscribed[0]?.plan ?? "";
  return plan === "" ? { kind: "none" } : { kind: "label", label: plan };
}
