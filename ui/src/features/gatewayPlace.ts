import { gatewayLabel } from "../model/agentProfile";
import { titleParts } from "../model/follow";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";

export interface GatewayPlace {
  surface: string;
  channel: string;
}

export function gatewayPlace(checks: readonly GatewayCheck[], gateway: string): GatewayPlace {
  return titleParts(gatewayTitle(checks, gateway, gatewayLabel(gateway)));
}

export function gatewayPlaceName(checks: readonly GatewayCheck[], gateway: string): string {
  const { surface, channel } = gatewayPlace(checks, gateway);
  return channel.startsWith("#") ? channel : surface;
}
