<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  header?: Snippet;
  footer?: Snippet;
  children: Snippet;
  overlay?: boolean;
  stacked?: boolean;
  flush?: boolean;
  height?: string | undefined;
}

let { label, header, footer, children, overlay = false, stacked = false, flush = false, height = undefined, fid = undefined }: Props = $props();
</script>

<aside class="side" class:overlay class:stacked style:height aria-label={label} data-fid={fid}>
  {#if header}
    <div class="head">{@render header()}</div>
  {/if}
  <div class="body" class:flush>{@render children()}</div>
  {#if footer}
    <div class="foot">{@render footer()}</div>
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
    box-shadow: var(--shadow);
  }

  .head {
    height: 44px;
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
  }

  .body {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 12px 14px;
  }

  .body.flush {
    padding: 0;
  }

  .foot {
    min-height: 48px;
    padding: 8px 10px 8px 14px;
    display: flex;
    align-items: center;
    gap: 8px;
    border-top: 1px solid var(--line);
    flex: none;
  }
</style>
