<script lang="ts">
import { onMount, type Snippet } from "svelte";
import { keepsFocusOnPress } from "../../model/dialogFocus";
import { isOnControl, trapTab } from "./dialogKeys";
import { useLayer } from "./useLayer.svelte";

interface Props {
  id: string;
  title: string;
  aside: string;
  onclose: () => void;
  onkey: (event: KeyboardEvent) => boolean;
  footer: Snippet;
  children: Snippet;
}

let { id, title, aside, onclose, onkey, footer, children }: Props = $props();

let card: HTMLDivElement | undefined = $state();

const isTopLayer = useLayer(undefined, {
  dismiss: () => {
    onclose();
    return true;
  },
});

function onmousedown(event: MouseEvent) {
  if (!(event.target instanceof Node) || !card?.contains(event.target)) {
    event.preventDefault();
    onclose();
  } else if (keepsFocusOnPress(isOnControl(event.target))) {
    event.preventDefault();
  }
}

function onkeydowncapture(event: KeyboardEvent) {
  if (isTopLayer() && onkey(event)) {
    event.preventDefault();
    event.stopPropagation();
  }
}

onMount(() => {
  card?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ focusVisible: false });
});
</script>

<svelte:window onkeydown={(event) => trapTab(event, card, isTopLayer)} />

<div class="scrim" role="presentation" {onmousedown}>
  <div {id} class="card" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" bind:this={card} {onkeydowncapture}>
    <div class="head">
      <h2 class="title">{title}</h2>
      <span class="aside">{aside}</span>
    </div>
    <div class="body">{@render children()}</div>
    <div class="foot">{@render footer()}</div>
  </div>
</div>

<style>
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 10;
    background: var(--scrim);
  }

  .card {
    position: absolute;
    left: max(var(--space-8), min(var(--size-165), calc(100% - var(--size-440) - var(--space-8))));
    top: var(--size-110);
    width: min(var(--size-440), calc(100% - var(--space-16)));
    max-height: calc(100% - var(--size-110) - var(--space-8));
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--line2);
    border-radius: var(--r-md);
    background: var(--pop);
    box-shadow: var(--popover-shadow);
    outline: none;
    animation: enter var(--motion) ease-out;
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }

  .head {
    height: 44px;
    padding: 0 var(--space-10) 0 var(--space-14);
    box-sizing: border-box;
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-bottom: 1px solid var(--line);
  }

  .title {
    margin: 0;
    flex: 1 1 auto;
    font-size: var(--fs-13);
    font-weight: 500;
    color: var(--fg);
  }

  .aside {
    font-size: var(--fs-11);
    color: var(--di);
  }

  .body {
    min-height: 0;
    padding: var(--space-4);
    overflow-y: auto;
  }

  .foot {
    min-height: 34px;
    padding: var(--space-6) var(--space-10) var(--space-6) var(--space-14);
    box-sizing: border-box;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-12);
    border-top: 1px solid var(--line);
    background: var(--foot);
    font-size: var(--fs-11);
    color: var(--di);
  }
</style>
