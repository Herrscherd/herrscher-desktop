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
    gap: 16px;
    min-height: 32px;
    padding: 6px 16px;
    overflow-x: auto;
    border-top: 1px solid var(--line);
    background: var(--bg);
  }
</style>
