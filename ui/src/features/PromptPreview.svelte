<script lang="ts">
import { Chip, CircleDot, Text } from "../lib/ui";
import type { ForgeIssue } from "../model/forge";
import { promptRuns } from "../model/promptRuns";

interface Props {
  prompt: string;
  issues: readonly ForgeIssue[];
}

let { prompt, issues }: Props = $props();
</script>

{#each promptRuns(prompt, issues) as run, index (index)}
  {#if run.kind === "issue"}<Chip tone="ok" icon={CircleDot} iconSize={11}>{run.text}</Chip>
  {:else if run.kind === "path"}<Text mono fontSize="var(--fs-12)" lineHeight="inherit" tone="title">{run.text}</Text>
  {:else}{run.text}{/if}
{/each}
