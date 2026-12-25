<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<nav class="channels" aria-label={label}>
  {@render children()}
</nav>

<style>
  .channels {
    display: flex;
    flex: 0 0 220px;
    flex-direction: column;
    gap: var(--space-1);
    min-height: 0;
    padding: var(--space-10) var(--space-8);
    border-right: 1px solid var(--line);
    background: var(--channels);
    overflow-y: auto;
  }
</style>
