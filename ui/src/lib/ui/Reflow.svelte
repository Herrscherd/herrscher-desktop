<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  gapCss: string;
  paddingCss: string;
  minHeight: number;
  divided?: boolean;
  children: Snippet;
}

let { gapCss, paddingCss, minHeight, divided = false, children }: Props = $props();
</script>

<div class="frame">
  <div
    class="row"
    class:divided
    style:gap={gapCss}
    style:padding={paddingCss}
    style:min-height="{minHeight}px"
  >
    {@render children()}
  </div>
</div>

<style>
  .frame {
    container-type: inline-size;
    min-width: 0;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
  }

  .divided {
    border-top: 1px solid var(--line);
  }

  @container (max-width: 517px) {
    .row {
      justify-content: flex-start;
    }
  }
</style>
