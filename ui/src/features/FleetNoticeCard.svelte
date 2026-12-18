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

const { t } = useLocale();
const unread = $derived(!workspace.readKeys.has(item.key));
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
    {#if unread}
      <Stack direction="row" align="center" justify="end" gap={1}>
        <Button size="sm" variant="ghost" onclick={() => workspace.markNotificationRead(item)}>
          {t("notifications.markRead")}
        </Button>
      </Stack>
    {/if}
  </Stack>
</Card>
