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
    padding: 8px 8px 4px;
  }

  .heading.dense {
    padding: 6px 8px 3px;
  }

  .heading.dense :global(.text) {
    display: block;
  }
</style>
