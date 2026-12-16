<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="group">{@render children()}</div>

<style>
  .group {
    margin-left: var(--space-6);
    padding-left: var(--space-12);
    border-left: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
</style>
