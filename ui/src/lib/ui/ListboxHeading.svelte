<script lang="ts">
import type { Snippet } from "svelte";
import Text from "./Text.svelte";

interface Props {
  dense?: boolean;
  children: Snippet;
}

let { dense = false, children }: Props = $props();
</script>

<div role="presentation" class="heading" class:dense>
  <Text size="xs" tone="di" weight={500}>{@render children()}</Text>
</div>

<style>
  .heading {
    padding: var(--space-8) var(--space-8) var(--space-4);
  }

  .heading.dense {
    padding: var(--space-6) var(--space-8) var(--space-3);
  }

  .heading.dense :global(.text) {
    display: block;
  }
</style>
