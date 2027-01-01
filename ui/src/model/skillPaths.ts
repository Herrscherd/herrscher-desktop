import { type PluginCall, pluginCall } from "../verbs/call";

export const skillProjectionsPath = ["skill", "projections"] as const;

export const skillProjectionsCall: PluginCall = pluginCall(skillProjectionsPath, {}, true);
