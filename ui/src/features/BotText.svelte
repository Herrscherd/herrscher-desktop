<script lang="ts">
import { Text } from "../lib/ui";
import type { TextPart } from "../model/agentBot";

interface Props {
  parts: readonly TextPart[];
}

let { parts }: Props = $props();
</script>

{#each parts as part, index (index)}{#if part.kind === "strong"}<Text size="sm" tone="fg" lineHeight="inherit">{part.text}</Text>{:else if part.kind === "code"}<Text size="caption" mono tone="mu" lineHeight="inherit">{part.text}</Text>{:else}{part.text}{/if}{/each}
