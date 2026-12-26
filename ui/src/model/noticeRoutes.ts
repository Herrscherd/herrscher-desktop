import type { Language } from "../i18n";
import { type PluginCall, pluginCall, pluginRead } from "../verbs/call";
import { loadDaemonVerbs, verbAt } from "./commands";
import type { Reading } from "./listing";
import { type NoticeEvent, noticeEvents } from "./notifications";
import { decodeJson, isRow, textList } from "./wire";

export const phoneSurface = "phone";

export const noticePaths = {
  read: ["notice", "routes"],
  write: ["notice", "route"],
} as const;

export type NoticeRoutes = Readonly<Partial<Record<NoticeEvent, readonly string[]>>>;

export interface NoticeRouting {
  routes: NoticeRoutes;
  writable: boolean;
}

export const unknownRouting: NoticeRouting = { routes: {}, writable: false };

export function parseNoticeRoutes(text: string): NoticeRoutes | null {
  const decoded = decodeJson(text);
  if (!isRow(decoded) || !isRow(decoded.routes)) {
    return null;
  }
  const routes: Partial<Record<NoticeEvent, readonly string[]>> = {};
  for (const event of noticeEvents) {
    if (Array.isArray(decoded.routes[event])) {
      routes[event] = textList(decoded.routes, event);
    }
  }
  return routes;
}

export function routeState(
  routes: NoticeRoutes,
  event: NoticeEvent,
  surface: string,
): boolean | "unknown" {
  return routes[event]?.includes(surface) ?? "unknown";
}

export const noticeRoutesCall: PluginCall = pluginCall(noticePaths.read, {}, true);

export async function loadNoticeRouting(language: Language): Promise<Reading<NoticeRouting>> {
  const verbs = await loadDaemonVerbs(language);
  if (!verbs.ok) {
    return verbs;
  }
  const writable = verbAt(verbs.items, noticePaths.write) !== null;
  if (verbAt(verbs.items, noticePaths.read) === null) {
    return { ok: true, value: { ...unknownRouting, writable } };
  }
  const routes = await pluginRead(noticeRoutesCall, language, parseNoticeRoutes);
  return routes.ok ? { ok: true, value: { routes: routes.value, writable } } : routes;
}

export function noticeRouteCall(event: NoticeEvent, surface: string, on: boolean): PluginCall {
  return pluginCall(noticePaths.write, { event, surface, value: on ? "on" : "off" }, false);
}
