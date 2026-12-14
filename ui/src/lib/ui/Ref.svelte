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
    gap: 4px;
    height: 20px;
    padding: 0 6px;
    border-radius: var(--r-xs);
    background: var(--ref);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
    vertical-align: -4px;
    font-variant-numeric: tabular-nums;
  }
</style>
