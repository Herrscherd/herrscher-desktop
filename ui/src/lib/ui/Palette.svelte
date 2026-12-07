<script lang="ts">
import type { Snippet } from "svelte";
import { onMount } from "svelte";

interface Props {
  label: string;
  onveil: () => void;
  search: Snippet;
  footer: Snippet;
  children: Snippet;
}

let { label, onveil, search, footer, children }: Props = $props();

const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
let scrim: HTMLDivElement | undefined = $state();
let panel: HTMLDivElement | undefined = $state();

function closeOnVeil(event: MouseEvent) {
  if (event.target === scrim) {
    onveil();
  }
}

$effect(() => {
  window.addEventListener("mousedown", closeOnVeil);
  return () => window.removeEventListener("mousedown", closeOnVeil);
});

onMount(() => {
  panel?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  return () => {
    if (returnFocus?.isConnected) {
      returnFocus.focus();
    }
  };
});
</script>

<div class="scrim" bind:this={scrim}>
  <div class="panel" role="dialog" aria-modal="true" aria-label={label} bind:this={panel}>
    <div class="search">
      {@render search()}
    </div>
    <div class="body">
      {@render children()}
    </div>
    <div class="foot">
      {@render footer()}
    </div>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 120px 16px 16px;
    background: var(--scrim);
  }

  .panel {
    width: min(600px, 100%);
    max-height: 100%;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--line2);
    border-radius: 14px;
    background: var(--pop);
    box-shadow: var(--popover-shadow);
    overflow: hidden;
    animation: enter var(--motion) ease-out;
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }

  .search {
    height: 48px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--line);
    flex: none;
  }

  .body {
    padding: 6px;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  .foot {
    height: 36px;
    padding: 0 16px;
    display: flex;
    align-items: center;
    gap: 14px;
    border-top: 1px solid var(--line);
    color: var(--di);
    font-size: 11.5px;
    flex: none;
  }
</style>
