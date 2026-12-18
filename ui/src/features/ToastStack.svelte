<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, IconButton, Stack, Text, Toaster, X } from "../lib/ui";
import { bodyOfNotification, toastTitleKey } from "../model/notifications";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
}

let { workspace, registry }: Props = $props();

const { t } = useLocale();
</script>

<Toaster label={t("notifications.toastsLabel")}>
  {#if registry.zoomRefused}
    <Card tone="warn">
      <Text size="sm" tone="fg">{t("appearance.zoomRefused")}</Text>
    </Card>
  {/if}
  {#if registry.saveNotice !== null}
    <Card tone="err">
      <Stack gap={1}>
        <Stack direction="row" align="center" gap={2}>
          <Stack grow>
            <Text weight={600} tone="fg">{registry.saveNotice.lead}</Text>
          </Stack>
          <IconButton
            glyph={X}
            label={t("notifications.dismiss")}
            size="sm"
            onclick={() => registry.dismissSaveNotice()}
          />
        </Stack>
        <Text size="sm" tone="mu">{registry.saveNotice.detail}</Text>
      </Stack>
    </Card>
  {/if}
  {#if workspace.toastView.shown.length > 0}
    {#each workspace.toastView.shown as toast (toast.item.key)}
      <Card tone="warn" label={t(toastTitleKey(toast.item))}>
        <Stack gap={1}>
          <Stack direction="row" align="center" gap={2}>
            <Text weight={600} tone="fg">{t(toastTitleKey(toast.item))}</Text>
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
          {#if toast.item.kind === "sessionNotice"}
            <Text size="sm" tone="mu" truncate>{t(toast.item.detail, toast.item.params)}</Text>
          {:else if bodyOfNotification(toast.item) !== ""}
            <Text size="sm" tone="mu" truncate>{bodyOfNotification(toast.item)}</Text>
          {/if}
          <Stack direction="row" align="center" justify="end">
            <Button
              size="sm"
              variant="ghost"
              disabled={!workspace.online}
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
