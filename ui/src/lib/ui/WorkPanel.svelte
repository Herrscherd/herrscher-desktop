<script lang="ts">
import type { Snippet } from "svelte";
import { trapTab } from "./dialogKeys";
import type { Fidable } from "./fid";
import { useLayer } from "./useLayer.svelte";

interface Props extends Fidable {
  label: string;
  overlay: boolean;
  whole: boolean;
  onshrink: () => void;
  children: Snippet;
}

let { fid = undefined, label, overlay, whole, onshrink, children }: Props = $props();

let element: HTMLElement | undefined = $state();
const focus = $derived(whole ? { tabindex: -1 } : {});

const isTopLayer = useLayer(() => whole, {
  dismiss: () => {
    onshrink();
    return true;
  },
});

function onkeydown(event: KeyboardEvent) {
  if (whole) {
    trapTab(event, element, isTopLayer);
  }
}

$effect(() => {
  if (whole) {
    element?.focus({ preventScroll: true });
  }
});
</script>

<svelte:window {onkeydown} />

<aside bind:this={element} class="work" class:overlay class:whole data-fid={fid} aria-label={label} {...focus}>
  {@render children()}
</aside>

<style>
  .work {
    --disabled-ink: var(--off);
    flex: 0 0 var(--size-540);
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-left: 1px solid var(--line);
    background: var(--sunk);
  }

  .work:focus {
    outline: none;
  }

  .work.overlay {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 4;
    width: min(var(--size-540), 100%);
    box-shadow: var(--shadow);
  }

  .work.whole {
    position: absolute;
    inset: 0;
    z-index: 4;
    width: auto;
    border-left: 0;
  }
</style>
