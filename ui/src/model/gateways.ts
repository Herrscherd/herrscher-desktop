import { type HealthCheck, type HealthState, type Notice, parseGroupChecks } from "./health";

export interface GatewayCheck {
  name: string;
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
    state: check.state,
    account: check.account,
    detail: check.detail,
  };
}
