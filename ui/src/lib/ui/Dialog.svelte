<script lang="ts">
import { onDestroy, type Snippet } from "svelte";
import { focusTrapTarget } from "./dialogFocus";
import IconButton from "./IconButton.svelte";
import { X } from "./icons";
import Text from "./Text.svelte";

interface Props {
  title: string;
  closeLabel: string;
  onclose: () => void;
  hints?: Snippet;
  children: Snippet;
}

let { title, closeLabel, onclose, hints, children }: Props = $props();

const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
let panel: HTMLDivElement | undefined = $state();
let scrim: HTMLDivElement | undefined = $state();

const focusable =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function keepFocusInside(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    onclose();
    return;
  }
  if (event.key !== "Tab" || panel === undefined) {
    return;
  }
  const targets = [...panel.querySelectorAll<HTMLElement>(focusable)];
  const active = document.activeElement;
  const current = active instanceof HTMLElement ? targets.indexOf(active) : -1;
  const next = focusTrapTarget(targets.length, current, event.shiftKey);
  if (next === null) {
    return;
  }
  event.preventDefault();
  targets[next]?.focus();
}

function focusPanelOnVeil(event: MouseEvent) {
  if (event.target !== scrim || panel === undefined) {
    return;
  }
  event.preventDefault();
  panel.focus();
}

$effect(() => {
  window.addEventListener("keydown", keepFocusInside);
  window.addEventListener("mousedown", focusPanelOnVeil);
  return () => {
    window.removeEventListener("keydown", keepFocusInside);
    window.removeEventListener("mousedown", focusPanelOnVeil);
  };
});

onDestroy(() => {
  returnFocus?.focus();
});
</script>

<div class="scrim" bind:this={scrim}>
  <div class="panel" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={panel}>
    <div class="head">
      <Text weight={500} tone="fg">{title}</Text>
      <span class="grow"></span>
      {#if hints}
        <span class="hints">{@render hints()}</span>
      {/if}
      <IconButton glyph={X} label={closeLabel} size="sm" onclick={onclose} />
    </div>
    <div class="body">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 12vh 16px 16px;
    background: var(--scrim);
  }

  .panel {
    width: min(680px, 100%);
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

  .panel:focus {
    outline: none;
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }

  .head {
    height: 44px;
    padding: 0 8px 0 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-bottom: 1px solid var(--line);
    flex: none;
  }

  .grow {
    flex: 1 1 auto;
  }

  .hints {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--di);
    white-space: nowrap;
  }

  .body {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    overflow: auto;
  }
</style>
