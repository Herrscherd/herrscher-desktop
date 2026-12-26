<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<section class="toaster" role="status" aria-live="polite" aria-label={label}>
  {@render children()}
</section>

<style>
  .toaster {
    position: fixed;
    right: var(--space-12);
    bottom: var(--space-12);
    z-index: 40;
    width: min(300px, calc(100vw - 24px));
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-8);
  }
</style>
