<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  width: number;
  top?: number;
  gap?: number;
  children: Snippet;
}

let { fid = undefined, width, top = 0, gap = 14, children }: Props = $props();
</script>

<div class="stage" data-fid={fid}>
  <div class="inner" style:width="{width}px" style:margin-top="{top}px" style:gap="{gap}px">
    {@render children()}
  </div>
</div>

<style>
  .stage {
    flex: 1 1 auto;
    min-height: 0;
    padding: 0 var(--space-24);
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow-y: auto;
  }

  .inner {
    max-width: 100%;
    display: flex;
    flex-direction: column;
  }
</style>
