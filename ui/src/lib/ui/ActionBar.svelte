<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  children: Snippet;
}

let { children, fid = undefined }: Props = $props();
</script>

<div class="action-bar" data-fid={fid}>{@render children()}</div>

<style>
  .action-bar {
    height: 44px;
    padding: 0 var(--space-14) 0 var(--space-20);
    border-top: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex: none;
    min-width: 0;
  }
</style>
