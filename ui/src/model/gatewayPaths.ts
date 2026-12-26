import { type PluginCall, pluginCall } from "../verbs/call";

export const gatewayPaths = {
  list: ["gateway", "list"],
  defaults: ["gateway", "defaults"],
  set: ["gateway", "set"],
  place: ["gateway", "place"],
  allow: ["gateway", "allow"],
  access: ["gateway", "access"],
} as const;

export const gatewayListCall: PluginCall = pluginCall(gatewayPaths.list, {}, true);
