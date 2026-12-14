import { type HealthState, healthStates, type Notice, oneOf, parseNotice } from "./health";
import { decodeJson, isRow, text } from "./wire";

export interface GatewayCheck {
  name: string;
  state: HealthState;
  isDefault: boolean;
  account: string;
  detail: Notice | null;
}

const gatewayGroup = "gateways";

export function parseGatewayChecks(json: string): GatewayCheck[] | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.checks)) {
    return null;
  }
  const gateways: GatewayCheck[] = [];
  for (const row of decoded.checks) {
    if (!isRow(row) || text(row, "group") !== gatewayGroup) {
      continue;
    }
    const name = text(row, "name");
    const state = oneOf(text(row, "state"), healthStates);
    if (name !== "" && state !== null) {
      gateways.push({
        name,
        state,
        isDefault: row.default === true,
        account: text(row, "account"),
        detail: parseNotice(text(row, "detail")),
      });
    }
  }
  return gateways;
}

export function defaultGateways(gateways: readonly GatewayCheck[]): GatewayCheck[] {
  return gateways.filter((gateway) => gateway.isDefault);
}
