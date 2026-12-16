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
    right: 16px;
    bottom: 16px;
    z-index: 40;
    width: min(360px, calc(100vw - 32px));
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-8);
  }
</style>
