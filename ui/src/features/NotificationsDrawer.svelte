<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Bell,
  CheckCheck,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  Moon,
  Popover,
  Segmented,
  Settings2,
  Spacer,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import { failureLead } from "../model/failure";
import {
  filteredNotifications,
  groupedByAge,
  type NotificationAge,
  type NotificationFilter,
  notificationFilters,
  unreadCount,
} from "../model/notifications";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";
import NotificationRow from "./NotificationRow.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
}

let { workspace, registry }: Props = $props();

const { language, t } = useLocale();
const quiet = $derived(workspace.quiet);
const quietProblem = $derived(quiet.refusal === null ? null : failureLead(quiet.refusal.failure, t));
const drawerId = "notifications-drawer";
const agePadding: Record<NotificationAge, string> = {
  now: "var(--space-6) var(--space-10) var(--space-2)",
  today: "var(--space-10) var(--space-10) var(--space-2)",
  older: "var(--space-10) var(--space-10) var(--space-2)",
};
let filter = $state<NotificationFilter>("all");
const bellLabel = $derived(
  workspace.unreadNotifications > 0
    ? t("notifications.bellUnread", { count: workspace.unreadNotifications })
    : t("notifications.title"),
);
const actionable = $derived(
  unreadCount(filteredNotifications(workspace.notifications, "actionable"), workspace.readKeys),
);
const groups = $derived(
  groupedByAge(filteredNotifications(workspace.notifications, filter), workspace.now),
);
const filters = $derived(
  notificationFilters.map((value) => ({
    value,
    label:
      value === "actionable" && actionable > 0
        ? t("notifications.filter.actionableCount", { count: actionable })
        : t(`notifications.filter.${value}`),
  })),
);

function toggle() {
  workspace.drawerOpen = !workspace.drawerOpen;
}

function close() {
  workspace.drawerOpen = false;
}

function openSettings() {
  close();
  registry.open(settingsRoute("notifications"));
}
</script>

<Popover
  id={drawerId}
  fid="notifications"
  open={workspace.drawerOpen}
  label={t("notifications.title")}
  width={404}
  fixed
  hugging
  flush
  scrolling
  onclose={close}
>
  {#snippet trigger()}
    <IconButton
      glyph={Bell}
      size="sm"
      glyphSize={15}
      marked={workspace.unreadNotifications > 0}
      label={bellLabel}
      expanded={workspace.drawerOpen}
      controls={workspace.drawerOpen ? drawerId : undefined}
      onclick={toggle}
    />
  {/snippet}
  {#snippet header()}
    <Stack direction="row" align="center" gap={2} grow>
      <Text weight={500} tone="fg">{t("notifications.title")}</Text>
      {#if workspace.unreadNotifications > 0}
        <Chip tone="info">{workspace.unreadNotifications}</Chip>
      {/if}
      <Spacer />
      <IconButton
        glyph={CheckCheck}
        size="sm"
        glyphSize={15}
        label={t("notifications.markAllRead")}
        disabled={workspace.unreadNotifications === 0}
        onclick={() => workspace.markAllNotificationsRead()}
      />
      <IconButton glyph={Settings2} size="sm" glyphSize={15} label={t("notifications.settings")} onclick={openSettings} />
    </Stack>
  {/snippet}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={2} grow>
      <Icon glyph={Moon} size={14} tone="mu" />
      <Text size="sm" tone="mu" grow>{t("notifications.quiet.title")}</Text>
      {#if quietProblem === null}
        <Text size="xs" tone="di">{t("notifications.quiet.approvalsOnly")}</Text>
      {:else}
        <Text size="xs" tone="err" role="alert" truncate title={quietProblem}>{quietProblem}</Text>
      {/if}
      <Switch
        checked={quiet.settings !== null && quiet.settings.window !== null}
        label={t("notifications.quiet.title")}
        disabled={quiet.settings === null || quiet.busy || !workspace.online}
        onchange={(on) => void quiet.enable(on, language)}
      />
    </Stack>
  {/snippet}
  {#if workspace.notifications.length === 0}
    <EmptyState glyph={Bell} title={t("notifications.empty")} description={t("notifications.emptyHint")} />
  {:else}
    <Stack direction="row" paddingCss="var(--space-8) var(--space-10) var(--space-4)">
      <Segmented
        label={t("notifications.filter.label")}
        options={filters}
        value={filter}
        onselect={(value) => {
          filter = value;
        }}
      />
    </Stack>
    <Stack paddingCss="var(--space-2) var(--space-4) var(--space-4)">
      {#each groups as { age, items } (age)}
        <Text as="h3" size="xs" weight={500} tone="di" paddingCss={agePadding[age]}>{t(`notifications.age.${age}`)}</Text>
        {#each items as item (item.key)}
          <NotificationRow {workspace} {registry} {item} />
        {/each}
      {:else}
        <Text as="p" size="sm" tone="di" paddingCss="var(--space-12) var(--space-10)">{t("notifications.filter.empty")}</Text>
      {/each}
    </Stack>
  {/if}
</Popover>
