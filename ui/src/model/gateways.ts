import type { HealthCheck, HealthSnapshot, HealthState, Notice } from "./health";

export const builtinSurfaces = ["terminal", "web"] as const;

export interface GatewayCheck {
  name: string;
  displayName: string;
  state: HealthState;
  account: string;
  detail: Notice | null;
  threadPerAgent?: boolean;
}

export function gatewayChecksOf(snapshot: HealthSnapshot): GatewayCheck[] {
  return snapshot.checks.filter((check) => check.group === "gateways").map(gatewayOf);
}

function gatewayOf(check: HealthCheck): GatewayCheck {
  return {
    name: check.name,
    displayName: check.displayName,
    state: check.state,
    account: check.account,
    detail: check.detail,
    ...(check.threadPerAgent === undefined ? {} : { threadPerAgent: check.threadPerAgent }),
  };
}

export function gatewayTitle(
  checks: readonly GatewayCheck[],
  kind: string,
  fallback: string,
): string {
  const displayName = checks.find((candidate) => candidate.name === kind)?.displayName ?? "";
  return displayName !== "" ? displayName : fallback;
}
