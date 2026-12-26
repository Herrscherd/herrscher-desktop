<script lang="ts">
import { Code, Text } from "../lib/ui";
import type { InlineRun } from "../model/markdown";

interface Props {
  parts: InlineRun[];
  small?: boolean;
}

let { parts, small = false }: Props = $props();
</script>

{#each parts as part, index (index)}
  {#if part.kind === "code"}
    <Code size={small ? "sm" : "md"}>{part.text}</Code>
  {:else if part.kind === "strong"}
    <Text as="strong" weight={600} tone="fg" fontSize="inherit" lineHeight="inherit">{part.text}</Text>
  {:else}
    {part.text}
  {/if}
{/each}
