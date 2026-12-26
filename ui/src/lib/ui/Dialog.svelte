<script lang="ts">
import { onMount, type Snippet } from "svelte";
import { focusTargetsOf, isFieldElement, trapTab } from "./dialogKeys";
import { focusOnOpen } from "./focusReturn";
import IconButton from "./IconButton.svelte";
import { X } from "./icons";
import Text from "./Text.svelte";
import { useLayer } from "./useLayer.svelte";

interface Props {
  title: string;
  closeLabel: string;
  onclose: () => void;
  hints?: Snippet;
  footer?: Snippet;
  compact?: boolean;
  children: Snippet;
}

let { title, closeLabel, onclose, hints, footer, compact = false, children }: Props = $props();

let panel: HTMLDivElement | undefined = $state();
let scrim: HTMLDivElement | undefined = $state();

function dismissOnEscape(): boolean {
  onclose();
  return true;
}

const isTopLayer = useLayer(undefined, { dismiss: dismissOnEscape });

function keepFocusInside(event: KeyboardEvent) {
  trapTab(event, panel, isTopLayer);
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

onMount(() => {
  if (panel !== undefined && !panel.contains(document.activeElement)) {
    focusOnOpen(panel, focusTargetsOf(panel), isFieldElement);
  }
});
</script>

<div class="scrim" class:compact bind:this={scrim}>
  <div class="panel" class:compact role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={panel}>
    <div class="head">
      <Text weight={500} tone="fg" size={compact ? "dialog" : "base"}>{title}</Text>
      <span class="grow"></span>
      {#if hints}
        <span class="hints">{@render hints()}</span>
      {/if}
      <IconButton glyph={X} label={closeLabel} size="sm" glyphSize={compact ? 15 : undefined} onclick={onclose} />
    </div>
    <div class="body" class:compact>
      {@render children()}
    </div>
    {#if footer}
      <div class="foot">{@render footer()}</div>
    {/if}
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
    padding: 12vh var(--space-16) var(--space-16);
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

  .scrim.compact {
    padding-top: var(--space-56);
    background: var(--scrim-compact);
  }

  .panel.compact {
    width: 660px;
    max-width: calc(100% - 32px);
    border-radius: 10px;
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
    height: 48px;
    padding: 0 var(--space-12) 0 var(--space-18);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-bottom: 1px solid var(--line);
    flex: none;
  }

  .grow {
    flex: 1 1 auto;
  }

  .hints {
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    font-size: var(--fs-11-5);
    color: var(--di);
    white-space: nowrap;
  }

  .body {
    padding: var(--space-16);
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    min-height: 0;
    overflow: auto;
  }

  .body.compact {
    padding: var(--space-8) var(--space-18) var(--space-4);
    gap: 0;
  }

  .foot {
    min-height: 52px;
    padding: var(--space-8) var(--space-12) var(--space-8) var(--space-18);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-8);
    border-top: 1px solid var(--line);
    background: var(--foot);
    flex: none;
  }
</style>
