<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  gapCss: string;
  paddingCss: string;
  wrappedPaddingCss?: string | undefined;
  minHeight: number;
  justify?: "start" | "end";
  divided?: boolean;
  background?: string | undefined;
  children: Snippet;
}

let {
  fid = undefined,
  gapCss,
  paddingCss,
  wrappedPaddingCss = undefined,
  minHeight,
  justify = "end",
  divided = false,
  background = undefined,
  children,
}: Props = $props();
</script>

<div class="frame">
  <div
    class="row"
    class:divided
    data-fid={fid}
    data-justify={justify}
    style:gap={gapCss}
    style:--reflow-padding={paddingCss}
    style:--reflow-wrapped-padding={wrappedPaddingCss ?? paddingCss}
    style:min-height="{minHeight}px"
    style:background
  >
    {@render children()}
  </div>
</div>

<style>
  .frame {
    container-type: inline-size;
    min-width: 0;
    flex: none;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: nowrap;
    padding: var(--reflow-padding);
  }

  .row[data-justify="start"] {
    justify-content: flex-start;
  }

  .divided {
    border-top: 1px solid var(--line);
  }

  @container (max-width: 517px) {
    .row {
      flex-wrap: wrap;
      justify-content: flex-start;
      padding: var(--reflow-wrapped-padding);
    }
  }
</style>
