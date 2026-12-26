import type { Notification } from "../model/notifications";
import { reviewRoute, sessionsRoute, settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";

export type NotificationTarget = "session" | "checks" | "changes";

const routes = {
  session: sessionsRoute,
  checks: reviewRoute("changes", { tab: "checks" }),
  changes: reviewRoute("changes"),
};

export function openNotified(
  item: Notification,
  { workspace, registry }: { workspace: Workspace; registry: Registry },
  target: NotificationTarget = "session",
) {
  if (item.session !== null) {
    if (workspace.online) {
      workspace.openNotification({ key: item.key, session: item.session });
      registry.open(routes[target]);
      workspace.drawerOpen = false;
    }
    return;
  }
  workspace.markNotificationRead(item);
  if (item.kind === "skillPending") {
    registry.open(settingsRoute("memory"));
    workspace.drawerOpen = false;
  }
}
