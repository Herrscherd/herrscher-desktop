<script lang="ts">
import type { Snippet } from "svelte";
import { onMount } from "svelte";
import { keepsFocusOnPress } from "../../model/dialogFocus";
import { isOnControl, trapTab } from "./dialogKeys";
import { useLayer } from "./useLayer.svelte";

interface Props {
  label: string;
  onclose: () => void;
  search: Snippet;
  footer: Snippet;
  children: Snippet;
}

let { label, onclose, search, footer, children }: Props = $props();

let scrim: HTMLDivElement | undefined = $state();
let panel: HTMLDivElement | undefined = $state();

function closeOnVeil(event: MouseEvent) {
  if (event.target === scrim) {
    onclose();
  }
}

function keepFocusOnPress(event: MouseEvent) {
  if (keepsFocusOnPress(isOnControl(event.target))) {
    event.preventDefault();
  }
}

function dismissOnEscape(): boolean {
  onclose();
  return true;
}

const isTopLayer = useLayer(undefined, { dismiss: dismissOnEscape });

function keepFocusInside(event: KeyboardEvent) {
  trapTab(event, panel, isTopLayer);
}

$effect(() => {
  window.addEventListener("mousedown", closeOnVeil);
  window.addEventListener("keydown", keepFocusInside);
  return () => {
    window.removeEventListener("mousedown", closeOnVeil);
    window.removeEventListener("keydown", keepFocusInside);
  };
});

onMount(() => {
  panel?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
});
</script>

<div class="scrim" bind:this={scrim}>
  <div
    class="panel"
    data-fid="palette"
    role="dialog"
    aria-modal="true"
    aria-label={label}
    tabindex="-1"
    bind:this={panel}
    onmousedown={keepFocusOnPress}
  >
    <div class="column">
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
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: var(--space-120) var(--space-16) var(--space-16);
    background: var(--scrim);
  }

  .panel {
    width: min(600px, 100%);
    border: 1px solid var(--line2);
    border-radius: var(--r-md);
    background: var(--pop);
    box-shadow: var(--popover-shadow);
    overflow: hidden;
    animation: enter var(--motion) ease-out;
  }

  .column {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - var(--space-120) - var(--space-16) - 2px);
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
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  .foot {
    min-height: 34px;
    padding: var(--space-6) var(--space-10) var(--space-6) var(--space-14);
    display: flex;
    align-items: center;
    gap: var(--space-12);
    border-top: 1px solid var(--line);
    background: var(--foot);
    color: var(--di);
    font-size: var(--fs-11);
    flex: none;
  }
</style>
