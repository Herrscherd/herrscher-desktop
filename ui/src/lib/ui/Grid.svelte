<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Gap } from "./tone";

interface Props {
  gap?: Gap;
  wide?: boolean;
  minColumn?: number | undefined;
  scaledGap?: boolean;
  children: Snippet;
}

let { gap = 4, wide = false, minColumn = undefined, scaledGap = false, children }: Props = $props();
</script>

<div class="frame">
  <div
    class="grid"
    class:wide
    style:gap={scaledGap ? densitySpace(gap) : `${gap * 4}px`}
    style:grid-template-columns={minColumn === undefined
      ? undefined
      : `repeat(auto-fit, minmax(min(${minColumn}px, 100%), 1fr))`}
  >
    {@render children()}
  </div>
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
