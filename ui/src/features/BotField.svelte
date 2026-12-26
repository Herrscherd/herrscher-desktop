<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  term: string;
  command?: boolean;
  first?: boolean;
  children: Snippet;
}

let { term, command = false, first = false, children }: Props = $props();
</script>

<Stack direction="row" align="center" gapCss="var(--space-12)" minHeight="var(--size-36)" divided={!first}>
  {#if command}
    <Text size="md" width="var(--size-72)" minWidth="var(--size-72)" truncate title={term}><Text mono size="sm" tone="fg">{term}</Text></Text>
  {:else}
    <Text size="md" tone="mu" width="var(--size-72)" minWidth="var(--size-72)">{term}</Text>
  {/if}
  {@render children()}
</Stack>
