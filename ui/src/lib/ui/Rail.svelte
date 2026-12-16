<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  label: string;
  children: Snippet;
  footer?: Snippet;
  element?: HTMLElement | undefined;
}

let { label, children, footer, element = $bindable(undefined) }: Props = $props();
</script>

<nav class="rail" aria-label={label} bind:this={element}>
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
    padding: 8px 0;
    gap: 4px;
  }

  .push {
    flex: 1 1 auto;
  }
</style>
