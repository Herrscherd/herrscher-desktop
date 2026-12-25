<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  tip: Snippet;
  children: Snippet;
}

let { tip, children }: Props = $props();

const hoverDelayMs = 400;
const edgeGap = 8;
let hovered = $state(false);
let focused = $state(false);
let anchor: HTMLDivElement | undefined = $state();
let bubble: HTMLDivElement | undefined = $state();
let placement = $state({ top: 0, left: 0 });
let hoverTimer: ReturnType<typeof setTimeout> | undefined;
const open = $derived(hovered || focused);

function enter() {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => {
    hovered = true;
  }, hoverDelayMs);
}

function leave() {
  clearTimeout(hoverTimer);
  hovered = false;
}

function focusIn(event: FocusEvent) {
  focused = event.target instanceof Element && event.target.matches(":focus-visible");
}

function dismiss() {
  leave();
  focused = false;
}

function dismissOnEscape(event: KeyboardEvent) {
  if (open && event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }
}

function place(anchored: HTMLElement, floating: HTMLElement) {
  const { top, bottom, left } = anchored.getBoundingClientRect();
  const { width, height } = floating.getBoundingClientRect();
  const fitsBelow = bottom + height + edgeGap <= window.innerHeight;
  placement = {
    top: fitsBelow ? bottom : Math.max(edgeGap, top - height),
    left: Math.max(edgeGap, Math.min(left, window.innerWidth - width - edgeGap)),
  };
}

function dismissOnScroll(event: Event) {
  if (!(event.target instanceof Node && bubble?.contains(event.target))) {
    dismiss();
  }
}

$effect(() => {
  if (anchor === undefined || bubble === undefined) {
    return;
  }
  bubble.showPopover();
  place(anchor, bubble);
  window.addEventListener("scroll", dismissOnScroll, true);
  window.addEventListener("resize", dismiss);
  return () => {
    window.removeEventListener("scroll", dismissOnScroll, true);
    window.removeEventListener("resize", dismiss);
  };
});

$effect(() => () => clearTimeout(hoverTimer));
</script>

<svelte:window onkeydowncapture={dismissOnEscape} />

<div
  bind:this={anchor}
  class="anchor"
  role="presentation"
  onpointerenter={enter}
  onpointerleave={leave}
  onfocusin={focusIn}
  onfocusout={() => (focused = false)}
>
  {@render children()}
  {#if open}
    <div
      bind:this={bubble}
      class="bubble"
      role="tooltip"
      popover="manual"
      style:top={`${placement.top}px`}
      style:left={`${placement.left}px`}
    >
      <div class="body">{@render tip()}</div>
    </div>
  {/if}
</div>

<style>
  .anchor {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .bubble {
    position: fixed;
    inset: auto;
    margin: 0;
    border: 0;
    padding: var(--space-6) 0;
    background: none;
    animation: open var(--motion) ease-out;
  }

  .body {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    max-width: min(420px, calc(100vw - 2 * var(--space-8)));
    max-height: 50vh;
    overflow-y: auto;
    padding: var(--space-8) var(--space-10);
    border: 1px solid var(--line2);
    border-radius: 8px;
    background: var(--pop);
    box-shadow: var(--popover-shadow);
  }

  @keyframes open {
    from {
      opacity: 0;
    }
  }
</style>
