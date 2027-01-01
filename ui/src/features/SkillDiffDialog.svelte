<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Dialog, DiffView, Spacer, Stack, Text } from "../lib/ui";
import { patchLines, type SkillChange } from "../model/skillProposals";

interface Props {
  title: string;
  change: SkillChange;
  onclose: () => void;
}

let { title, change, onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog {title} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack direction="column" gap={3}>
    {#each change.files as file (file.file)}
      <Stack direction="column" gap={1}>
        {#if file.binary}
          <Text size="sm" tone="tx" mono wrap="anywhere">{file.file}</Text>
          <Text size="sm" tone="mu">{t("skills.diff.binary")}</Text>
        {:else}
          <DiffView variant="excerpt" lines={patchLines(file, t("skills.diff.head", { file: file.file }), t("skills.diff.gap"))} />
        {/if}
        {#if file.truncated}
          <Text size="sm" tone="warn">{t("skills.diff.truncated")}</Text>
        {/if}
      </Stack>
    {/each}
  </Stack>
  {#snippet footer()}
    <Spacer />
    <Button variant="outline" size="sm" onclick={onclose}>{t("hosts.dialog.close")}</Button>
  {/snippet}
</Dialog>
