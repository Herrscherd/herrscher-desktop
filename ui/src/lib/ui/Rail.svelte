<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
  footer?: Snippet;
}

let { label, children, footer }: Props = $props();
</script>

<nav class="rail" aria-label={label}>
  {@render children()}
  {#if footer}
    <span class="push"></span>
    {@render footer()}
  {/if}
</nav>

<style>
  .rail {
    flex: 0 0 var(--rail-width);
    height: 100%;
    background: var(--rail);
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-8) 0;
    gap: var(--space-4);
  }

  .push {
    flex: 1 1 auto;
  }
</style>
