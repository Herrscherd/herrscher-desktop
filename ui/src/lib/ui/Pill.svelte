<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<span class="pill" role="img" aria-label={label} title={label}>{@render children()}</span>

<style>
  .pill {
    height: 24px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    flex: none;
    background: var(--tile);
    white-space: nowrap;
  }
</style>
