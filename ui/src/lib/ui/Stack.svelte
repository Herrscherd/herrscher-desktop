<script lang="ts">
import type { Snippet } from "svelte";
import type { Gap } from "./tone";

interface Props {
  direction?: "row" | "column";
  gap?: Gap;
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  justify?: "start" | "center" | "end" | "between";
  grow?: boolean;
  basis?: number | undefined;
  maxWidth?: number | undefined;
  center?: boolean;
  wrap?: boolean;
  padding?: Gap;
  paddingX?: Gap;
  paddingCss?: string | undefined;
  gutter?: boolean;
  height?: number | undefined;
  sunk?: boolean;
  relative?: boolean;
  scrollX?: boolean;
  children: Snippet;
}

let {
  direction = "column",
  gap = 0,
  align = "stretch",
  justify = "start",
  grow = false,
  basis = undefined,
  maxWidth = undefined,
  center = false,
  wrap = false,
  padding = 0,
  paddingX,
  paddingCss,
  gutter = false,
  height = undefined,
  sunk = false,
  relative = false,
  scrollX = false,
  children,
}: Props = $props();
</script>

<div
  class="stack"
  class:grow
  class:center
  class:wrap
  class:sunk
  class:relative
  class:scrollX
  style:flex-direction={direction}
  style:height={height === undefined ? undefined : `${height}px`}
  style:flex-basis={basis === undefined ? undefined : `${basis}px`}
  style:max-width={maxWidth === undefined ? undefined : `${maxWidth}px`}
  style:gap="{gap * 4}px"
  style:padding={paddingCss ?? `${padding * 4}px`}
  style:padding-inline={paddingX === undefined ? (gutter ? "24px" : undefined) : `${paddingX * 4}px`}
  data-align={align}
  data-justify={justify}
>
  {@render children()}
</div>

<style>
  .stack {
    display: flex;
    min-width: 0;
    align-items: stretch;
  }

  .grow {
    flex: 1 1 auto;
    min-height: 0;
  }

  .center {
    margin-inline: auto;
  }

  .wrap {
    flex-wrap: wrap;
  }

  .sunk {
    background: var(--sunk);
  }

  .relative {
    position: relative;
  }

  .scrollX {
    overflow-x: auto;
    scrollbar-width: thin;
  }

  .scrollX > :global(*) {
    min-width: auto;
  }

  .stack[data-align="start"] {
    align-items: flex-start;
  }

  .stack[data-align="center"] {
    align-items: center;
  }

  .stack[data-align="end"] {
    align-items: flex-end;
  }

  .stack[data-align="baseline"] {
    align-items: baseline;
  }

  .stack[data-justify="center"] {
    justify-content: center;
  }

  .stack[data-justify="end"] {
    justify-content: flex-end;
  }

  .stack[data-justify="between"] {
    justify-content: space-between;
  }
</style>
