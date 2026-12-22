<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  wrap?: boolean;
  children: Snippet;
}

let { label, wrap = false, children, fid = undefined }: Props = $props();
</script>

<section class="toolbar" class:wrap aria-label={label} data-fid={fid}>{@render children()}</section>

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

  .toolbar.wrap {
    height: auto;
    min-height: 44px;
    padding-block: var(--space-8);
    box-sizing: border-box;
    flex-wrap: wrap;
  }
</style>
