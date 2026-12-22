<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<div class="trace">{@render children()}</div>

<style>
  .trace {
    margin-left: var(--space-6);
    padding-left: var(--space-12);
    border-left: 1px solid var(--line);
  }
</style>
