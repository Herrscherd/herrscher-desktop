<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, IconButton, Stack, Text, Toaster, X } from "../lib/ui";
import type { NotificationItem } from "../model/notifications";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
}

let { workspace }: Props = $props();

const { t } = useLocale();

function bodyOf(item: NotificationItem): string {
  return item.kind === "approval" ? item.subject : item.text;
}

function toneOf(item: NotificationItem): "neutral" | "warn" | "err" {
  if (item.kind === "approval") {
    return "warn";
  }
  return item.kind === "failed" ? "err" : "neutral";
}
</script>

{#if workspace.toastView.shown.length > 0}
  <Toaster label={t("notifications.toastsLabel")}>
    {#each workspace.toastView.shown as toast (toast.item.key)}
      <Card tone={toneOf(toast.item)} label={t(`notifications.kind.${toast.item.kind}`)}>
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
          {#if bodyOf(toast.item) !== ""}
            <Text size="sm" tone="mu" truncate>{bodyOf(toast.item)}</Text>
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
  </Toaster>
{/if}
