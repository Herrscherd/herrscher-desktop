<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<section class="status-bar" aria-label={label}>{@render children()}</section>

<style>
  .status-bar {
    display: flex;
    align-items: center;
    gap: var(--space-16);
    min-height: 32px;
    padding: var(--space-6) var(--space-16);
    overflow-x: auto;
    border-top: 1px solid var(--line);
    background: var(--bg);
  }
</style>
