<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Fidable } from "./fid";
import "./layout.css";
import { type Gap, type Tone, type Wash, washTokens } from "./tone";

interface BaseProps extends Fidable {
  direction?: "row" | "column";
  gap?: Gap;
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  justify?: "start" | "center" | "end" | "between";
  wrap?: boolean;
  block?: boolean;
  padding?: Gap;
  paddingX?: Gap;
  paddingCss?: string | undefined;
  gapCss?: string | undefined;
  minWidthCss?: string | undefined;
  gutter?: boolean;
  sunk?: boolean;
  highlight?: boolean;
  rounded?: boolean;
  relative?: boolean;
  scrollY?: boolean;
  divided?: boolean;
  underlined?: boolean;
  ruled?: boolean;
  framed?: boolean;
  wash?: Wash | undefined;
  tone?: Tone | undefined;
  minHeight?: string | undefined;
  maxHeight?: string | undefined;
  id?: string | undefined;
  children: Snippet;
}

interface LayoutProps {
  grow?: boolean;
  basisCss?: string | undefined;
  maxWidthCss?: string | undefined;
  height?: string | undefined;
  scrollX?: boolean;
  marginCss?: string | undefined;
}

type Props = BaseProps &
  (
    | (LayoutProps & { narrowWrap?: false })
    | {
        narrowWrap: true;
        grow?: never;
        basisCss?: never;
        maxWidthCss?: never;
        height?: never;
        scrollX?: never;
        marginCss?: never;
      }
  );

let {
  fid = undefined,
  direction = "column",
  gap = 0,
  align = "stretch",
  justify = "start",
  grow = false,
  wrap = false,
  narrowWrap = false,
  block = false,
  padding = 0,
  paddingX,
  paddingCss,
  gapCss = undefined,
  basisCss = undefined,
  maxWidthCss = undefined,
  minWidthCss = undefined,
  gutter = false,
  height = undefined,
  sunk = false,
  highlight = false,
  rounded = false,
  relative = false,
  scrollX = false,
  scrollY = false,
  marginCss = undefined,
  divided = false,
  underlined = false,
  ruled = false,
  framed = false,
  wash = undefined,
  tone = undefined,
  minHeight = undefined,
  maxHeight = undefined,
  id = undefined,
  children,
}: Props = $props();

function revealFocused(event: FocusEvent) {
  if (event.target instanceof HTMLElement) {
    event.target.scrollIntoView({ inline: "nearest", block: "nearest" });
  }
}
</script>

{#snippet stackBody()}
<div
  class="stack ui-stack"
  {id}
  data-fid={fid}
  onfocusin={scrollX ? revealFocused : undefined}
  class:grow
  class:wrap
  class:narrowWrap
  class:block
  class:sunk
  class:highlight
  class:rounded
  class:relative
  class:scrollX
  class:scrollY
  class:ui-divided={divided}
  class:underlined
  class:ruled
  class:framed
  style:flex-direction={direction}
  style:margin={marginCss}
  style:background={wash === undefined ? undefined : washTokens[wash]}
  style:height={height}
  style:min-height={minHeight}
  style:max-height={maxHeight}
  style:gap={gapCss ?? densitySpace(gap)}
  style:--stack-basis={basisCss ?? "auto"}
  style:padding={paddingCss ?? densitySpace(padding)}
  style:padding-inline={paddingX === undefined
    ? gutter
      ? "24px"
      : undefined
    : densitySpace(paddingX)}
  style:min-width={minWidthCss}
  style:max-width={maxWidthCss}
  style:width={maxWidthCss === undefined ? undefined : "100%"}
  style:margin-inline={maxWidthCss === undefined ? undefined : "auto"}
  style:box-sizing={maxWidthCss === undefined ? undefined : "border-box"}
  data-align={align}
  data-justify={justify}
  data-tone={tone}
>
  {@render children()}
</div>
{/snippet}

{#if narrowWrap}
  <div class="reflow">{@render stackBody()}</div>
{:else}
  {@render stackBody()}
{/if}

<style>
  .stack {
    display: flex;
    min-width: 0;
    align-items: stretch;
    flex-basis: var(--stack-basis);
  }

  .grow {
    flex: 1 1 var(--stack-basis);
    min-height: 0;
  }

  .wrap {
    flex-wrap: wrap;
  }

  .block {
    display: block;
  }

  .reflow {
    container: stack-reflow / inline-size;
    width: 100%;
    flex: 0 1 auto;
    min-width: 0;
  }

  @container stack-reflow (max-width: 517px) {
    .narrowWrap {
      flex-wrap: wrap;
    }
  }

  .sunk {
    background: var(--sunk);
  }

  .ruled {
    border-top: 1px solid var(--line);
  }

  .framed {
    border-radius: 6px;
    background: var(--search);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .highlight {
    background: var(--active);
    border-radius: 8px;
  }

  .rounded {
    border-radius: 6px;
  }

  .underlined {
    box-sizing: border-box;
    border-bottom: 1px solid var(--line);
  }

  .relative {
    position: relative;
  }

  .scrollX {
    overflow-x: auto;
    scroll-padding: 4px;
    scrollbar-width: thin;
  }

  .scrollY {
    overflow-y: auto;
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
