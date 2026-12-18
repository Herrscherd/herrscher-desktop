<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Dot, Spacer, Stack, Text } from "../lib/ui";
import type { FleetNotice } from "../model/notifications";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  item: FleetNotice;
}

let { workspace, item }: Props = $props();

const { language, t } = useLocale();
const unread = $derived(!workspace.readKeys.has(item.key));
const clock = $derived(
  new Date(item.at).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }),
);
</script>

<Card tone={item.tone} label={t(item.title)}>
  <Stack gap={1}>
    <Stack direction="row" align="center" gap={2}>
      {#if unread}
        <Dot tone="warn" label={t("notifications.unread")} />
      {/if}
      <Text weight={600} tone="fg">{t(item.title)}</Text>
      <Spacer />
    </Stack>
    <Text size="sm" tone="mu">{t(item.detail, item.params)}</Text>
    <Text size="xs" tone="di" numeric>{clock}</Text>
    {#if item.session !== null || unread}
      <Stack direction="row" align="center" justify="start" gap={2}>
        {#if item.session !== null}
          {@const session = item.session}
          <Button
            size="sm"
            variant="ghost"
            disabled={!workspace.online}
            onclick={() => workspace.openNotification({ key: item.key, session })}
          >
            {t("notifications.fleet.openLog")}
          </Button>
        {/if}
        {#if unread}
          <Button size="sm" variant="ghost" onclick={() => workspace.markNotificationRead(item)}>
            {t("notifications.markRead")}
          </Button>
        {/if}
      </Stack>
    {/if}
  </Stack>
</Card>
