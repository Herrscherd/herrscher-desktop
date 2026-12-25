<script lang="ts">
import { useLocale } from "../i18n/context";
import { CircleAlert, FileText, LiveStatus, RemovableChip, Stack } from "../lib/ui";
import type { Attachments } from "../model/attachments.svelte";

interface Props {
  attachments: Attachments;
  disabled?: boolean;
}

let { attachments, disabled = false }: Props = $props();

const { t } = useLocale();
const refused = $derived(
  attachments.refusals
    .map((refusal) => t(`composer.attachment.${refusal.code}`, { detail: refusal.detail }))
    .join(" "),
);
</script>

{#if attachments.files.length > 0}
  <Stack direction="row" wrap gap={2} paddingCss="0 0 var(--space-8)">
    {#each attachments.files as file (file.path)}
      <RemovableChip
        glyph={FileText}
        label={file.name}
        removeLabel={t("composer.detach", { name: file.name })}
        {disabled}
        onremove={() => attachments.remove(file.path)}
      />
    {/each}
  </Stack>
{/if}
<LiveStatus
  tone="err"
  glyph={CircleAlert}
  message={refused}
/>
