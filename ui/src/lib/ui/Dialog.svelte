<script lang="ts">
import { onDestroy, type Snippet } from "svelte";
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
  const first = targets[0];
  const last = targets[targets.length - 1];
  if (first === undefined || last === undefined) {
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !panel.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

onDestroy(() => {
  returnFocus?.focus();
});
</script>

<div class="scrim">
  <div class="panel" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={panel} onkeydown={keepFocusInside}>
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
