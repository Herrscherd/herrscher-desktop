<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bell, Button, Chip, EmptyState, IconButton, Popover, Spacer, Stack, Text } from "../lib/ui";
import { groupNotifications, inTab, type NotificationTab } from "../model/notifications";
import type { Workspace } from "../model/workspace.svelte";
import NotificationCard from "./NotificationCard.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();
const tabs: readonly NotificationTab[] = ["all", "todo", "failures"];
const drawerId = "notifications-drawer";
let tab = $state<NotificationTab>("all");
const visible = $derived(inTab(workspace.notifications, tab));
const groups = $derived(groupNotifications(visible, workspace.now));
const bellLabel = $derived(
  workspace.unreadNotifications > 0
    ? t("notifications.bellUnread", { count: workspace.unreadNotifications })
    : t("notifications.title"),
);

function toggle() {
  workspace.drawerOpen = !workspace.drawerOpen;
}

function close() {
  workspace.drawerOpen = false;
}
</script>

<Popover
  id={drawerId}
  open={workspace.drawerOpen}
  label={t("notifications.title")}
  width={404}
  align="start"
  fixed
  onclose={close}
>
  {#snippet trigger()}
    <IconButton
      glyph={Bell}
      label={bellLabel}
      expanded={workspace.drawerOpen}
      controls={workspace.drawerOpen ? drawerId : undefined}
      onclick={toggle}
    />
    {#if workspace.unreadNotifications > 0}
      <Chip tone="err" size="xs">{workspace.unreadNotifications}</Chip>
    {/if}
  {/snippet}
  <Stack gap={2} padding={2}>
    <Stack direction="row" align="center" gap={1}>
      {#each tabs as candidate (candidate)}
        <Button
          size="sm"
          variant="ghost"
          pressed={tab === candidate}
          onclick={() => {
            tab = candidate;
          }}
        >
          {t(`notifications.tab.${candidate}`)}
        </Button>
      {/each}
      <Spacer />
      <Button size="sm" variant="ghost" onclick={() => workspace.markAllNotificationsRead()}>
        {t("notifications.markAllRead")}
      </Button>
    </Stack>
    {#if visible.length === 0}
      <EmptyState glyph={Bell} title={t("notifications.empty")} description={t("notifications.emptyHint")} />
    {/if}
    {#if groups.recent.length > 0}
      <Stack gap={1}>
        <Text size="xs" tone="mu" weight={500}>{t("notifications.recent")}</Text>
        {#each groups.recent as item (item.key)}
          <NotificationCard {workspace} {item} />
        {/each}
      </Stack>
    {/if}
    {#if groups.earlier.length > 0}
      <Stack gap={1}>
        <Text size="xs" tone="mu" weight={500}>{t("notifications.earlier")}</Text>
        {#each groups.earlier as item (item.key)}
          <NotificationCard {workspace} {item} />
        {/each}
      </Stack>
    {/if}
    <Stack direction="row" align="center" gap={2}>
      <Stack gap={0}>
        <Text tone="fg">{t("notifications.dnd")}</Text>
        <Text size="xs" tone="mu">{t("notifications.dndHint")}</Text>
      </Stack>
      <Spacer />
      <Button
        size="sm"
        variant="outline"
        pressed={workspace.doNotDisturb}
        onclick={() => workspace.setDoNotDisturb(!workspace.doNotDisturb)}
      >
        {workspace.doNotDisturb ? t("notifications.dndOn") : t("notifications.dndOff")}
      </Button>
    </Stack>
  </Stack>
</Popover>
