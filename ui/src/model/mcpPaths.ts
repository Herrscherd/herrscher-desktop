import { type PluginCall, pluginCall } from "../verbs/call";
import type { MCPLoading } from "./mcp";

export const mcpPaths = {
  discover: ["mcp", "discover"],
  providers: ["mcp", "providers"],
  loading: ["mcp", "loading"],
} as const;

export const mcpDiscoverCall: PluginCall = pluginCall(mcpPaths.discover, {}, true);
export const mcpProvidersCall: PluginCall = pluginCall(mcpPaths.providers, {}, true);

export function loadingCall(name: string, mode: MCPLoading): PluginCall {
  return pluginCall(mcpPaths.loading, { name, mode }, false);
}
