<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  header?: Snippet;
  footer?: Snippet | undefined;
  dock?: Snippet | undefined;
  children: Snippet;
  overlay?: boolean;
  stacked?: boolean;
  flush?: boolean;
}

let { fid = undefined, label, header, footer, dock, children, overlay = false, stacked = false, flush = false }: Props = $props();
</script>

<aside class="side" class:overlay class:stacked data-fid={fid} aria-label={label}>
  {#if header}
    <div class="head">{@render header()}</div>
  {/if}
  <div class="body" class:flush>{@render children()}</div>
  {#if footer}
    <div class="foot">{@render footer()}</div>
  {/if}
  {#if dock}
    <div class="dock">{@render dock()}</div>
  {/if}
</aside>

<style>
  .side {
    flex: 0 0 344px;
    min-width: 0;
    border-left: 1px solid var(--line);
    background: var(--side);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .side.stacked {
    flex: none;
    width: 100%;
    border-left: 0;
    border-top: 1px solid var(--line);
  }

  .side.overlay {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 4;
    width: min(344px, 100%);
    box-shadow: var(--shadow);
  }

  .head {
    height: 44px;
    padding: 0 var(--space-10) 0 var(--space-14);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
  }

  .body {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: var(--space-12) var(--space-14);
  }

  .body.flush {
    padding: 0;
  }

  .dock {
    flex: none;
  }

  .foot {
    min-height: 48px;
    padding: var(--space-8) var(--space-10) var(--space-8) var(--space-14);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-top: 1px solid var(--line);
    flex: none;
  }
</style>
