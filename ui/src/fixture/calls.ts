import { pluginArgv } from "../verbs/argv";
import type { PluginCall } from "../verbs/call";

export function lineOf(call: PluginCall): string {
  return pluginArgv(call.path, call.params, call.json).join(" ");
}

export function replyTo(call: PluginCall, value: unknown): Record<string, string> {
  return { [lineOf(call)]: JSON.stringify(value) };
}
