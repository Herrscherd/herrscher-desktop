<script lang="ts">
import { Text } from "../lib/ui";
import type { Tone } from "../lib/ui/tone";
import { inlineRuns } from "../model/markdown";

interface Props {
  source: string;
  tone?: Tone;
  fontSize?: string;
}

let { source, tone = "di", fontSize = "inherit" }: Props = $props();
</script>

{#each inlineRuns(source) as run, index (index)}
  {#if run.kind === "code"}<Text {tone} mono {fontSize} lineHeight="inherit">{run.text}</Text>{:else}{run.text}{/if}
{/each}
