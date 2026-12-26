<script lang="ts">
import type { Snippet } from "svelte";
import Text from "./Text.svelte";

interface Props {
  dense?: boolean;
  snug?: boolean;
  children: Snippet;
}

let { dense = false, snug = false, children }: Props = $props();
</script>

<div role="presentation" class="heading" class:dense class:snug>
  <Text size="xs" tone="di" weight={500}>{@render children()}</Text>
</div>

<style>
  .heading {
    padding: var(--space-8) var(--space-8) var(--space-4);
  }

  .heading.dense {
    padding: var(--space-6) var(--space-8) var(--space-3);
  }

  .heading.snug {
    padding: var(--space-4) var(--space-10) var(--space-2);
  }

  .heading:is(.dense, .snug) :global(.text) {
    display: block;
  }
</style>
