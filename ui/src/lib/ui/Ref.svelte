<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<span class="ref">{@render children()}</span>

<style>
  .ref {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    height: 20px;
    padding: 0 var(--space-6);
    border-radius: var(--r-xs);
    background: var(--ref);
    font-size: var(--fs-12-5);
    font-weight: 500;
    color: var(--fg);
    vertical-align: -4px;
    font-variant-numeric: tabular-nums;
  }
</style>
