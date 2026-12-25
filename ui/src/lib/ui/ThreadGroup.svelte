<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<nav class="group" aria-label={label}>
  {@render children()}
</nav>

<style>
  .group {
    display: flex;
    flex-direction: column;
    margin: var(--space-4) var(--space-6) var(--space-6) var(--space-22);
  }
</style>
