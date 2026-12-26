<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Gap } from "./tone";

interface Props {
  gap?: Gap;
  wide?: boolean;
  pair?: boolean;
  minColumn?: number | undefined;
  children: Snippet;
}

let { gap = 4, wide = false, pair = false, minColumn = undefined, children }: Props = $props();
</script>

<div class="frame">
  <div
    class="grid"
    class:wide
    class:pair
    style:gap={densitySpace(gap)}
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

  .grid.pair {
    display: flex;
  }

  .grid.pair > :global(*) {
    flex: 1 1 auto;
    min-width: 40%;
  }

  @container (min-width: 880px) {
    .grid.wide {
      display: flex;
    }

    .grid.wide > :global(*) {
      flex: 1 1 0;
      min-width: 0;
    }
  }
</style>
