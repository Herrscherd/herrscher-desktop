import {
  type HealthCheck,
  type HealthSnapshot,
  type HealthState,
  type Notice,
  parseHealth,
} from "./health";

export interface GatewayCheck {
  name: string;
  displayName: string;
  state: HealthState;
  account: string;
  detail: Notice | null;
}

export function parseGatewayChecks(json: string): GatewayCheck[] | null {
  const snapshot = parseHealth(json);
  return snapshot === null ? null : gatewayChecksOf(snapshot);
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
