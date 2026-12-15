import {
  type HealthCheck,
  type HealthState,
  identityLabel,
  type Notice,
  parseGroupChecks,
} from "./health";

export interface GatewayCheck {
  name: string;
  displayName: string;
  logo: string;
  state: HealthState;
  account: string;
  detail: Notice | null;
}

export function parseGatewayChecks(json: string): GatewayCheck[] | null {
  const checks = parseGroupChecks(json, "gateways");
  return checks === null ? null : checks.map(gatewayOf);
}

function gatewayOf(check: HealthCheck): GatewayCheck {
  return {
    name: check.name,
    displayName: check.displayName,
    logo: check.logo,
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
  const check = checks.find((candidate) => candidate.name === kind);
  return check === undefined ? fallback : identityLabel(check);
}
