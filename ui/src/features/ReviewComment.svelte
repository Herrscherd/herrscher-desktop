<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { Code, Stack, Text } from "../lib/ui";
import { formatDateTime } from "../model/format";
import { inlineRuns } from "../model/markdown";
import { ageText } from "../model/reviewers";

interface Props {
  author: string;
  body: string;
  createdAt: string;
  now: number;
  mark?: Snippet | undefined;
  chips?: Snippet | undefined;
  actions?: Snippet | undefined;
}

let { author, body, createdAt, now, mark, chips, actions }: Props = $props();

const { language, t } = useLocale();
</script>

<Stack gapCss="var(--space-4)">
  <Stack direction="row" gap={2} align="center" wrap>
    {@render mark?.()}
    <Text size="md" tone="fg" weight={500} truncate minWidth="min-content" title={author}>{author}</Text>
    {@render chips?.()}
    <Text size="xs" tone="di" wrap="nowrap" title={formatDateTime(language, createdAt)}>{ageText(now, createdAt, t)}</Text>
    {@render actions?.()}
  </Stack>
  <Text size="md" tone="tx" wrap="pre" loose>{#each inlineRuns(body) as run}{#if run.kind === "code"}<Code>{run.text}</Code>{:else if run.kind === "strong"}<Text as="strong" size="md" tone="tx" weight={600}>{run.text}</Text>{:else}{run.text}{/if}{/each}</Text>
</Stack>
