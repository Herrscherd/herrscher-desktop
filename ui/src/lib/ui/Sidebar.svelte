<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  header: Snippet;
  children: Snippet;
  footer?: Snippet | undefined;
  overlay?: boolean;
  width?: number;
  wide?: boolean;
  headPadding?: string | undefined;
  footPadding?: string | undefined;
  fill?: boolean;
  flush?: boolean;
  sunk?: boolean;
  element?: HTMLElement | undefined;
}

let { label, header, children, footer, overlay = false, width = undefined, wide = false, headPadding = undefined, footPadding = undefined, fill = false, flush = false, sunk = false, element = $bindable(), fid = undefined }: Props = $props();
</script>

<aside bind:this={element} data-popover-column class="sidebar" class:overlay class:fill class:flush class:sunk class:wide style:flex-basis={width === undefined ? undefined : `${width}px`} aria-label={label} data-fid={fid}>
  <div class="head" style:padding={headPadding}>{@render header()}</div>
  <div class="body">{@render children()}</div>
  {#if footer}
    <div class="foot" style:padding={footPadding}>{@render footer()}</div>
  {/if}
</aside>

<style>
  .sidebar {
    flex: 0 0 288px;
    min-width: 0;
    height: 100%;
    overflow: hidden;
    background: var(--sb);
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
  }

  .sidebar.sunk {
    background: var(--rail);
  }

  .sidebar.wide {
    flex-grow: 1;
    border-right: 0;
  }

  .sidebar.overlay {
    position: absolute;
    top: 0;
    bottom: 0;
    left: var(--rail-width);
    z-index: 4;
    box-shadow: var(--shadow);
  }

  .head {
    min-height: 44px;
    padding: 0 var(--space-8);
    display: flex;
    align-items: center;
    gap: var(--space-4);
    flex: none;
  }

  .body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding-bottom: var(--space-8);
  }

  .foot {
    min-height: 48px;
    padding: 0 var(--space-8);
    border-top: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
  }

  .sidebar.fill .body {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding-bottom: 0;
  }

  .sidebar.flush .head {
    height: 44px;
  }

  .sidebar.flush .body {
    padding-bottom: 0;
  }

  .sidebar.flush .foot {
    height: 48px;
  }
</style>
