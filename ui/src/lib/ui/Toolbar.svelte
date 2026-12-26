<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  wrap?: boolean;
  dense?: boolean;
  children: Snippet;
}

let { label, wrap = false, dense = false, children, fid = undefined }: Props = $props();
</script>

<section class="toolbar" class:wrap class:dense aria-label={label} data-fid={fid}>{@render children()}</section>

<style>
  .toolbar {
    height: 44px;
    padding: 0 var(--space-16);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    min-width: 0;
  }

  .toolbar.dense {
    height: 40px;
    padding: 0 var(--space-14);
  }

  .toolbar.wrap {
    height: auto;
    min-height: 44px;
    padding-block: var(--space-8);
    box-sizing: border-box;
    flex-wrap: wrap;
  }

  .toolbar.wrap.dense {
    min-height: 40px;
  }
</style>
