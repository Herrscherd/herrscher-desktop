<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import { fitHeader } from "./headerFit";

interface Props extends Fidable {
  label: string;
  header?: Snippet;
  children: Snippet;
  band?: Snippet;
  side?: Snippet | undefined;
  fluidHeader?: boolean;
  focusable?: boolean;
  element?: HTMLElement | undefined;
}

let { label, header, children, band, side, fluidHeader = false, focusable = false, element = $bindable(), fid = undefined }: Props = $props();

const focus = $derived(focusable ? { tabindex: -1 } : {});
</script>

<main bind:this={element} class="pane" data-popover-column aria-label={label} {...focus}>
  {#if header}
    <header class="top" class:fluid={fluidHeader} data-fid={fid} use:fitHeader>{@render header()}</header>
  {/if}
  {@render band?.()}
  {#if side}
    <div class="body">
      <div class="content" data-popover-column>{@render children()}</div>
      {@render side()}
    </div>
  {:else}
    {@render children()}
  {/if}
</main>

<style>
  .pane {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .pane:focus {
    outline: none;
  }

  .top {
    height: 44px;
    padding: 0 var(--space-8) 0 var(--space-16);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    min-width: 0;
  }

  .body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
  }

  .content {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .top.fluid,
  :global(header.top[data-wrapped]) {
    height: auto;
    min-height: 44px;
    padding: var(--space-7) var(--space-8) var(--space-8) var(--space-16);
    border-bottom: 0;
    box-shadow: inset 0 -1px 0 var(--line);
    flex-wrap: wrap;
  }

  :global(header.top[data-wrapped]) {
    row-gap: var(--space-4);
  }

  :global(header.top[data-wrapped] > .spacer) {
    flex-basis: 100%;
  }

  :global(header.top[data-wrapped] > .spacer + *) {
    margin-left: auto;
  }

  :global(header.top [data-collapsed]) {
    display: none;
  }
</style>
