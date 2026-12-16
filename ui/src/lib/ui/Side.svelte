<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  header?: Snippet;
  children: Snippet;
  width?: number;
}

let { label, header, children, width = 344, fid = undefined }: Props = $props();
</script>

<aside class="side" style:flex-basis={`${width}px`} aria-label={label} data-fid={fid}>
  <div class="head">{#if header}{@render header()}{/if}</div>
  <div class="body">{@render children()}</div>
</aside>

<style>
  .side {
    flex: 0 0 auto;
    min-width: 0;
    border-left: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    flex-direction: column;
    overflow: hidden;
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
    min-height: 0;
    overflow: hidden;
  }
</style>
