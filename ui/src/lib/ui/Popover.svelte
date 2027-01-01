<script lang="ts">
import { type Snippet, untrack } from "svelte";
import { cssPixels } from "./cssProperty";
import { trapTab } from "./dialogKeys";
import { laneSpan, type PopoverAlign, popoverLeft } from "./popoverLeft";
import { popoverEdgeGap as edgeGap, popoverAnchorGap, popoverTop } from "./popoverTop";
import Text from "./Text.svelte";
import { useLayer } from "./useLayer.svelte";

interface Props {
  open: boolean;
  label: string;
  id?: string | undefined;
  fid?: string | undefined;
  wrapper?: HTMLDivElement | undefined;
  width?: number | undefined;
  align?: PopoverAlign | undefined;
  gap?: number | undefined;
  shift?: number | undefined;
  fixed?: boolean | undefined;
  beside?: boolean | undefined;
  flush?: boolean | undefined;
  padded?: boolean | "roomy" | undefined;
  snapped?: boolean | undefined;
  compactHead?: boolean | undefined;
  headless?: boolean | undefined;
  hugging?: boolean | undefined;
  above?: boolean | undefined;
  docked?: boolean | undefined;
  filling?: boolean | undefined;
  scrolling?: boolean | undefined;
  headFid?: string | undefined;
  footFid?: string | undefined;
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
  gap = popoverAnchorGap,
  shift = 0,
  fixed = false,
  beside = false,
  flush = false,
  padded = false,
  snapped = true,
  compactHead = false,
  headless = false,
  hugging = false,
  above = false,
  docked = false,
  filling = false,
  scrolling = false,
  headFid = undefined,
  footFid = undefined,
  inset = undefined,
  onclose,
  trigger,
  header,
  footer,
  children,
}: Props = $props();

let placement = $state({ top: 0, left: 0 });
let pop: HTMLDivElement | undefined = $state();
let room = $state<number | null>(null);
const dismissible = $derived(onclose !== undefined);
const pinned = $derived(fixed || beside || inset !== undefined);
function dismissOnEscape(): boolean {
  onclose?.();
  return true;
}

const isTopLayer = useLayer(() => open && dismissible, { dismiss: dismissOnEscape });

function columnOf(host: HTMLDivElement): HTMLElement {
  return host.closest<HTMLElement>("[data-popover-column]") ?? document.documentElement;
}

function laneOf(host: HTMLDivElement): DOMRect {
  return (host.closest("[data-popover-lane]") ?? host).getBoundingClientRect();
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
  const lane = laneOf(wrapper);
  const anchored = popoverTop(align === "lane" ? laneSpan(lane) : anchor, pop?.getBoundingClientRect().height ?? 0, window.innerHeight, gap);
  const top = snapped ? Math.round(anchored) : anchored;
  const left = Math.round(
    popoverLeft({
      align,
      width,
      shift,
      anchor,
      lane: lane.left,
      column: columnOf(wrapper).getBoundingClientRect(),
      window: { left: 0, right: window.innerWidth },
    }),
  );
  if (top !== current.top || left !== current.left) {
    placement = { top, left };
  }
}

function measureRoom() {
  const dock = pop?.offsetParent?.getBoundingClientRect();
  room = dock === undefined ? null : Math.floor(dock.top - 2 * edgeGap);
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
  const mutations = new MutationObserver(place);
  if (pop !== undefined) {
    resizes.observe(pop);
  }
  if (wrapper !== undefined) {
    resizes.observe(columnOf(wrapper));
    mutations.observe(columnOf(wrapper), { childList: true, characterData: true, subtree: true });
  }
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  return () => {
    resizes.disconnect();
    mutations.disconnect();
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
  };
});

$effect(() => {
  const dock = pop?.offsetParent;
  if (!open || !docked || !dock) {
    return;
  }
  measureRoom();
  const resizes = new ResizeObserver(measureRoom);
  resizes.observe(dock);
  window.addEventListener("resize", measureRoom);
  return () => {
    resizes.disconnect();
    window.removeEventListener("resize", measureRoom);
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

<div class="anchor" class:docked class:hugging class:filling bind:this={wrapper}>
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
      class:docked
      class:beside
      class:scrolling
      class:padded={padded !== false}
      class:roomy={padded === "roomy"}
      class:whole={headless && flush}
      class:placed={inset !== undefined}
      class:compact={compactHead}
      style:top={pinned ? `${placement.top}px` : undefined}
      style:--pop-top={`${placement.top}px`}
      style:left={fixed || inset !== undefined ? `${placement.left}px` : undefined}
      style:width={`${width}px`}
      style:max-height={docked && room !== null ? `${room}px` : undefined}
      role="dialog"
      aria-label={label}
      tabindex="-1"
    >
      <div class="column">
        {#if !headless}
          <div class="head" class:compact={compactHead} data-fid={headFid}>
            {#if header}
              {@render header()}
            {:else}
              <Text weight={500} tone="fg">{label}</Text>
            {/if}
          </div>
        {/if}
        <div class="content" class:flush={flush || padded !== false}>
          {@render children()}
        </div>
        {#if footer}
          <div class="foot" data-fid={footFid}>{@render footer()}</div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .anchor {
    position: relative;
    flex: none;
  }

  .anchor.docked {
    position: static;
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
    white-space: normal;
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

  .pop.docked {
    overflow-y: auto;
    top: auto;
    right: auto;
    bottom: calc(100% + 8px);
    left: 0;
    max-width: 100%;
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

  .pop.roomy {
    padding: var(--space-6);
  }

  .pop.whole {
    display: flex;
    flex-direction: column;
  }

  .pop.placed {
    right: auto;
    z-index: 30;
  }

  .pop.compact {
    padding: var(--space-4);
  }

  .pop.fixed {
    max-width: calc(100vw - var(--space-16));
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

  .column {
    display: contents;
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
  }

  .pop.beside > .column {
    display: flex;
    flex-direction: column;
    max-height: calc(var(--popover-beside-max-height) - 2px);
  }

  .pop.scrolling {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - var(--pop-top) - var(--space-12));
  }

  .pop:is(.beside, .scrolling) :is(.head, .foot) {
    flex: none;
  }

  .pop:is(.beside, .scrolling) .content {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
</style>
