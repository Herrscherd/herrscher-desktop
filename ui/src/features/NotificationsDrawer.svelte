<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bell, Button, Chip, EmptyState, IconButton, Popover, Spacer, Stack, Text } from "../lib/ui";
import type { Workspace } from "../model/workspace.svelte";
import FleetNoticeCard from "./FleetNoticeCard.svelte";
import NotificationCard from "./NotificationCard.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();
const drawerId = "notifications-drawer";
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
    <Stack direction="row" align="center" gap={2}>
      <Chip tone="info" size="xs">{workspace.notifications.length}</Chip>
      <Spacer />
      <Button size="sm" variant="ghost" onclick={() => workspace.markAllNotificationsRead()}>
        {t("notifications.markAllRead")}
      </Button>
    </Stack>
    {#if workspace.notifications.length === 0}
      <EmptyState glyph={Bell} title={t("notifications.empty")} description={t("notifications.emptyHint")} />
    {:else}
      <Stack gap={1}>
        <Text size="xs" tone="mu" weight={500}>{t("notifications.pending")}</Text>
        {#each workspace.notifications as item (item.key)}
          {#if item.kind === "fleet"}
            <FleetNoticeCard {workspace} {item} />
          {:else}
            <NotificationCard {workspace} {item} />
          {/if}
        {/each}
      </Stack>
    {/if}
  </Stack>
</Popover>
