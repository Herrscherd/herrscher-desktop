import type { AccountLimits } from "./providers";

type AccountLimitsFields = Pick<AccountLimits, "vendor" | "account"> & Partial<AccountLimits>;

export function accountLimits(fields: AccountLimitsFields): AccountLimits {
  return { plan: "", status: "ready", limits: [], projectCount: 0, ...fields };
}
