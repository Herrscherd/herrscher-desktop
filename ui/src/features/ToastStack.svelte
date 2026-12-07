<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, IconButton, Stack, Text, Toaster, X } from "../lib/ui";
import { bodyOfNotification, toneOfNotification } from "../model/notifications";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();
</script>

<Toaster label={t("notifications.toastsLabel")}>
  {#if workspace.toastView.shown.length > 0}
    {#each workspace.toastView.shown as toast (toast.item.key)}
      <Card tone={toneOfNotification(toast.item)} label={t(`notifications.kind.${toast.item.kind}`)}>
        <Stack gap={1}>
          <Stack direction="row" align="center" gap={2}>
            <Text weight={600} tone="fg">{t(`notifications.kind.${toast.item.kind}`)}</Text>
            <Stack grow>
              <Text size="xs" tone="mu" mono truncate>{toast.item.session}</Text>
            </Stack>
            <IconButton
              glyph={X}
              label={t("notifications.dismiss")}
              size="sm"
              onclick={() => workspace.dismissToast(toast.item.key)}
            />
          </Stack>
          {#if bodyOfNotification(toast.item) !== ""}
            <Text size="sm" tone="mu" truncate>{bodyOfNotification(toast.item)}</Text>
          {/if}
          <Stack direction="row" align="center" justify="end">
            <Button
              size="sm"
              variant="ghost"
              onclick={() => {
                workspace.dismissToast(toast.item.key);
                workspace.openNotification(toast.item);
              }}
            >
              {t("notifications.open")}
            </Button>
          </Stack>
        </Stack>
      </Card>
    {/each}
    {#if workspace.toastView.hidden > 0}
      <Stack direction="row" justify="end">
        <Button
          size="sm"
          variant="ghost"
          onclick={() => {
            workspace.drawerOpen = true;
          }}
        >
          {t("notifications.more", { count: workspace.toastView.hidden })}
        </Button>
      </Stack>
    {/if}
  {/if}
</Toaster>
