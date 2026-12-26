<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, IconButton, Stack, Text, Toaster, X } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";
import NotificationToast from "./NotificationToast.svelte";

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
  {#if workspace.toast !== null}
    {#key workspace.toast.item.key}
      <NotificationToast {workspace} {registry} toast={workspace.toast} />
    {/key}
  {/if}
</Toaster>
