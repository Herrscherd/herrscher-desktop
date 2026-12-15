<script lang="ts">
import type { Snippet } from "svelte";
import { onMount } from "svelte";
import { keepsFocusOnPress } from "../../model/dialogFocus";
import { handleDialogKey, isOnControl } from "./dialogKeys";
import { useLayer } from "./useLayer.svelte";

interface Props {
  label: string;
  onclose: () => void;
  search: Snippet;
  footer: Snippet;
  children: Snippet;
}

let { label, onclose, search, footer, children }: Props = $props();

const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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

const isTopLayer = useLayer();

function keepFocusInside(event: KeyboardEvent) {
  handleDialogKey(event, panel, onclose, isTopLayer);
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
  return () => {
    if (returnFocus?.isConnected) {
      returnFocus.focus();
    }
  };
});
</script>

<div class="scrim" bind:this={scrim}>
  <div
    class="panel"
    role="dialog"
    aria-modal="true"
    aria-label={label}
    tabindex="-1"
    bind:this={panel}
    onmousedown={keepFocusOnPress}
  >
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
    border-radius: var(--r-md);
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
    padding: 4px;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
  }

  .foot {
    min-height: 34px;
    padding: 6px 10px 6px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    border-top: 1px solid var(--line);
    background: var(--foot);
    color: var(--di);
    font-size: 11px;
    flex: none;
  }
</style>
