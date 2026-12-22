<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  children: Snippet;
}

let { label, children, fid = undefined }: Props = $props();
</script>

<section class="toolbar" aria-label={label} data-fid={fid}>{@render children()}</section>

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
</style>
