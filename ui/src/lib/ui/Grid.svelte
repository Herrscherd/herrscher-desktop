<script lang="ts">
import type { Snippet } from "svelte";
import type { Gap } from "./tone";

interface Props {
  gap?: Gap;
  wide?: boolean;
  children: Snippet;
}

let { gap = 4, wide = false, children }: Props = $props();
</script>

<div class="frame">
  <div class="grid" class:wide style:gap="{gap * 4}px">{@render children()}</div>
</div>

<style>
  .frame {
    container-type: inline-size;
    min-width: 0;
  }

  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
  }

  @container (min-width: 880px) {
    .grid.wide {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
