<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  current?: boolean;
  children: Snippet;
}

let { fid = undefined, current = false, children }: Props = $props();
</script>

<div class="row" class:current data-fid={fid}>
  {@render children()}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-12);
    padding: var(--space-8);
    border-radius: 6px;
  }

  .row.current {
    background: var(--strong-fill);
  }
</style>
