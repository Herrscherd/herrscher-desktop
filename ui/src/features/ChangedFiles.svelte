<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Stack, Text } from "../lib/ui";
import { fileCountKey, fileStatusLetter, fileStatusTone, type ReviewChanges } from "../model/review";
import ChangeCounts from "./ChangeCounts.svelte";

interface Props {
  changes: ReviewChanges;
}

let { changes }: Props = $props();

const { t } = useLocale();
</script>

<Card bare paddingCss="var(--space-4) 0">
  <Stack direction="row" gap={2} align="center" paddingCss="var(--space-4) var(--space-10)">
    <Stack grow>
      <Text size="xs" tone="di" weight={500} truncate>{t("panel.changed")}, {t(fileCountKey(changes.totals.files), { files: changes.totals.files })}</Text>
    </Stack>
    <ChangeCounts added={changes.totals.added} removed={changes.totals.removed} />
  </Stack>
  {#each changes.files as file (file.path)}
    <Stack direction="row" gap={2} align="center" height="var(--size-26)" paddingCss="0 var(--space-10)">
      <Text size="xs" mono width="var(--size-10)" tone={fileStatusTone(file.status)}>{fileStatusLetter(file.status)}</Text>
      <Stack grow>
        <Text fontSize="var(--fs-11-5)" tone="title" mono truncate title={file.path}>{file.path}</Text>
      </Stack>
      <ChangeCounts added={file.added} removed={file.removed} />
    </Stack>
  {/each}
</Card>
