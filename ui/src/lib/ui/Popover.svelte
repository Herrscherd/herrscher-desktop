<script lang="ts">
import { type Snippet, untrack } from "svelte";
import { trapTab } from "./dialogKeys";
import { popoverTop } from "./popoverPlace";
import Text from "./Text.svelte";
import { useLayer } from "./useLayer.svelte";

interface Props {
  open: boolean;
  label: string;
  id?: string | undefined;
  fid?: string | undefined;
  wrapper?: HTMLDivElement | undefined;
  width?: number | undefined;
  align?: "start" | "end" | undefined;
  centerOffset?: number | undefined;
  fixed?: boolean | undefined;
  beside?: boolean | undefined;
  flush?: boolean | undefined;
  padded?: boolean | undefined;
  compactHead?: boolean | undefined;
  hugging?: boolean | undefined;
  above?: boolean | undefined;
  filling?: boolean | undefined;
  headFid?: string | undefined;
  inset?: { top: number; right: number } | undefined;
  onclose?: (() => void) | undefined;
  trigger: Snippet;
  header?: Snippet | undefined;
  footer?: Snippet | undefined;
  children: Snippet;
}

let {
  open,
  label,
  id,
  fid = undefined,
  wrapper = $bindable(undefined),
  width = 352,
  align = "end",
  centerOffset = undefined,
  fixed = false,
  beside = false,
  flush = false,
  padded = false,
  compactHead = false,
  hugging = false,
  above = false,
  filling = false,
  headFid = undefined,
  inset = undefined,
  onclose,
  trigger,
  header,
  footer,
  children,
}: Props = $props();

const edgeGap = 8;
const anchorGap = 6;
let placement = $state({ top: 0, left: 0 });
let pop: HTMLDivElement | undefined = $state();
const dismissible = $derived(onclose !== undefined);
const pinned = $derived(fixed || beside || inset !== undefined);
function dismissOnEscape(): boolean {
  onclose?.();
  return true;
}

const isTopLayer = useLayer(() => open && dismissible, { dismiss: dismissOnEscape });

function centerX(host: HTMLDivElement, anchor: DOMRect): number {
  const container = host.offsetParent;
  const box = container instanceof HTMLElement ? container.getBoundingClientRect() : anchor;
  return box.left + box.width / 2;
}

function alignedLeft(host: HTMLDivElement, anchor: DOMRect): number {
  if (centerOffset !== undefined) {
    return centerX(host, anchor) - centerOffset;
  }
  return align === "start" ? anchor.left : anchor.right - width;
}

function cssPixels(name: string): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
}

function besideTop(anchor: DOMRect): number {
  const lowest = window.innerHeight - (pop?.offsetHeight ?? 0) - edgeGap;
  return Math.max(edgeGap, Math.min(anchor.top + cssPixels("--popover-beside-lift"), lowest));
}

function insetPlacement(edges: { top: number; right: number }): { top: number; left: number } {
  const frame = pop?.offsetParent?.getBoundingClientRect() ?? { top: 0, left: 0 };
  const maxLeft = window.innerWidth - width - edgeGap;
  const viewportLeft = Math.max(edgeGap, Math.min(window.innerWidth - edges.right - width, maxLeft));
  return { top: edges.top - frame.top, left: viewportLeft - frame.left };
}

function place() {
  if (inset !== undefined) {
    const next = insetPlacement(inset);
    const current = untrack(() => placement);
    if (next.top !== current.top || next.left !== current.left) {
      placement = next;
    }
    return;
  }
  if (wrapper === undefined) {
    return;
  }
  const anchor = wrapper.getBoundingClientRect();
  const current = untrack(() => placement);
  if (beside) {
    const top = besideTop(anchor);
    if (top !== current.top) {
      placement = { top, left: current.left };
    }
    return;
  }
  const aligned = alignedLeft(wrapper, anchor);
  const maxLeft = window.innerWidth - width - edgeGap;
  const top = popoverTop(anchor, pop?.offsetHeight ?? 0, window.innerHeight, anchorGap, edgeGap);
  const left = Math.max(edgeGap, Math.min(aligned, maxLeft));
  if (top !== current.top || left !== current.left) {
    placement = { top, left };
  }
}

function keepFocusInside(event: KeyboardEvent) {
  trapTab(event, pop, isTopLayer);
}

function controlledByTarget(target: EventTarget | null): boolean {
  return id !== undefined && target instanceof Element && target.closest(`[aria-controls="${id}"]`) !== null;
}

function dismissOnPress(event: MouseEvent) {
  if (
    onclose !== undefined &&
    wrapper !== undefined &&
    !wrapper.contains(event.target as Node) &&
    !controlledByTarget(event.target)
  ) {
    onclose();
  }
}

$effect(() => {
  if (!open || !pinned) {
    return;
  }
  place();
  const resizes = new ResizeObserver(place);
  if (pop !== undefined) {
    resizes.observe(pop);
  }
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  return () => {
    resizes.disconnect();
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
  };
});

$effect(() => {
  if (!open || !dismissible) {
    return;
  }
  const opened = untrack(() => pop);
  if (opened?.contains(document.activeElement) === false) {
    opened.focus();
  }
  window.addEventListener("keydown", keepFocusInside);
  window.addEventListener("mousedown", dismissOnPress);
  return () => {
    window.removeEventListener("keydown", keepFocusInside);
    window.removeEventListener("mousedown", dismissOnPress);
  };
});
</script>

<div class="anchor" class:hugging class:filling bind:this={wrapper}>
  {@render trigger()}
  {#if open}
    <div
      bind:this={pop}
      {id}
      data-fid={fid}
      class="pop"
      class:start={align === "start"}
      class:fixed
      class:above
      class:beside
      class:padded
      class:placed={inset !== undefined}
      class:compact={compactHead}
      style:top={pinned ? `${placement.top}px` : undefined}
      style:left={fixed || inset !== undefined ? `${placement.left}px` : undefined}
      style:width={`${width}px`}
      role="dialog"
      aria-label={label}
      tabindex="-1"
    >
      <div class="head" class:compact={compactHead} data-fid={headFid}>
        {#if header}
          {@render header()}
        {:else}
          <Text weight={500} tone="fg">{label}</Text>
        {/if}
      </div>
      <div class="content" class:flush={flush || padded}>
        {@render children()}
      </div>
      {#if footer}
        <div class="foot">{@render footer()}</div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .anchor {
    position: relative;
    flex: none;
  }

  .anchor.hugging {
    display: flex;
  }

  .anchor.filling {
    flex: 1 1 auto;
    min-width: 0;
  }

  .pop {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 5;
    border: 1px solid var(--line2);
    border-radius: 10px;
    background: var(--pop);
    box-shadow: var(--popover-shadow);
    transform-origin: top right;
    animation: open var(--motion) ease-out;
  }

  .pop.start {
    right: auto;
    left: 0;
    transform-origin: top left;
  }

  .pop.above {
    top: auto;
    bottom: calc(100% + 6px);
    transform-origin: bottom left;
  }

  .pop.fixed {
    position: fixed;
    right: auto;
    z-index: 30;
  }

  .pop.padded {
    padding: var(--space-4);
  }

  .pop.placed {
    right: auto;
    z-index: 30;
  }

  .pop.compact {
    padding: var(--space-4);
  }

  .pop:focus {
    outline: none;
  }

  @keyframes open {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  .head {
    height: 44px;
    padding: 0 var(--space-10) 0 var(--space-14);
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--line);
  }

  .head.compact {
    height: 40px;
    padding: 0 var(--space-6) 0 var(--space-10);
    border-bottom: 0;
  }

  .content {
    padding: var(--space-4);
  }

  .content.flush {
    padding: 0;
  }

  .pop.compact .content {
    padding: 0;
  }

  .foot {
    min-height: 34px;
    padding: var(--space-6) var(--space-10) var(--space-6) var(--space-14);
    display: flex;
    align-items: center;
    gap: var(--space-12);
    border-top: 1px solid var(--line);
    background: var(--foot);
    font-size: var(--fs-11);
    color: var(--di);
  }

  .pop.beside {
    position: fixed;
    right: auto;
    left: calc(var(--rail-width) + var(--space-8));
    z-index: 30;
    transform-origin: top left;
    display: flex;
    flex-direction: column;
    max-height: var(--popover-beside-max-height);
  }

  .pop.beside > .head,
  .pop.beside > .foot {
    flex: none;
  }

  .pop.beside > .content {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
</style>
