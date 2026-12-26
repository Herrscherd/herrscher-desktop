import { type PluginCall, pluginCall } from "../verbs/call";

export const noticePaths = {
  read: ["notice", "routes"],
  write: ["notice", "route"],
} as const;

export const noticeRoutesCall: PluginCall = pluginCall(noticePaths.read, {}, true);
