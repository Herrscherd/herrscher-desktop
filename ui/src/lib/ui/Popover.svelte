<script lang="ts">
import { type Snippet, untrack } from "svelte";
import { trapTab } from "./dialogKeys";
import Text from "./Text.svelte";
import { useLayer } from "./useLayer.svelte";

interface Props {
  open: boolean;
  label: string;
  id?: string | undefined;
  wrapper?: HTMLDivElement | undefined;
  width?: number | undefined;
  align?: "start" | "end" | undefined;
  fixed?: boolean | undefined;
  flush?: boolean | undefined;
  compactHead?: boolean | undefined;
  onclose?: (() => void) | undefined;
  fid?: string | undefined;
  trigger: Snippet;
  head?: Snippet | undefined;
  footer?: Snippet | undefined;
  children: Snippet;
}

let {
  open,
  label,
  id,
  wrapper = $bindable(undefined),
  width = 352,
  align = "end",
  fixed = false,
  flush = false,
  compactHead = false,
  onclose,
  fid,
  trigger,
  head,
  footer,
  children,
}: Props = $props();

const edgeGap = 8;
const anchorGap = 6;
let placement = $state({ top: 0, left: 0 });
let pop: HTMLDivElement | undefined = $state();
const dismissible = $derived(onclose !== undefined);
function dismissOnEscape(): boolean {
  onclose?.();
  return true;
}

const isTopLayer = useLayer(() => open && dismissible, { dismiss: dismissOnEscape });

function place() {
  if (wrapper === undefined) {
    return;
  }
  const anchor = wrapper.getBoundingClientRect();
  const aligned = align === "start" ? anchor.left : anchor.right - width;
  const maxLeft = window.innerWidth - width - edgeGap;
  const top = anchor.bottom + anchorGap;
  const left = Math.max(edgeGap, Math.min(aligned, maxLeft));
  const current = untrack(() => placement);
  if (top !== current.top || left !== current.left) {
    placement = { top, left };
  }
}

function keepFocusInside(event: KeyboardEvent) {
  trapTab(event, pop, isTopLayer);
}

function dismissOnPress(event: MouseEvent) {
  if (onclose !== undefined && wrapper !== undefined && !wrapper.contains(event.target as Node)) {
    onclose();
  }
}

$effect(() => {
  if (!open || !fixed) {
    return;
  }
  place();
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  return () => {
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
  };
});

$effect(() => {
  if (!open || !dismissible) {
    return;
  }
  untrack(() => pop)?.focus();
  window.addEventListener("keydown", keepFocusInside);
  window.addEventListener("mousedown", dismissOnPress);
  return () => {
    window.removeEventListener("keydown", keepFocusInside);
    window.removeEventListener("mousedown", dismissOnPress);
  };
});
</script>

<div class="anchor" bind:this={wrapper}>
  {@render trigger()}
  {#if open}
    <div
      bind:this={pop}
      {id}
      class="pop"
      class:start={align === "start"}
      class:fixed
      data-fid={fid}
      style:top={fixed ? `${placement.top}px` : undefined}
      style:left={fixed ? `${placement.left}px` : undefined}
      style:width={`${width}px`}
      role="dialog"
      aria-label={label}
      tabindex="-1"
    >
      <div class="head" class:compact={compactHead}>
        {#if head}
          {@render head()}
        {:else}
          <Text weight={500} tone="fg">{label}</Text>
        {/if}
      </div>
      <div class="content" class:flush>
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

  .pop.fixed {
    position: fixed;
    right: auto;
    z-index: 30;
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
    padding: 0 10px 0 14px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--line);
  }

  .head.compact {
    height: 40px;
    padding: 0 6px 0 10px;
  }

  .content {
    padding: 4px;
  }

  .content.flush {
    padding: 0;
  }

  .foot {
    min-height: 34px;
    padding: 6px 10px 6px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    border-top: 1px solid var(--line);
    background: var(--foot);
    font-size: 11px;
    color: var(--di);
  }
</style>
