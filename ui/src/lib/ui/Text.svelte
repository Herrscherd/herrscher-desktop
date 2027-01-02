<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import type { Tone } from "./tone";

interface Props extends Fidable {
  id?: string | undefined;
  as?: "span" | "div" | "p" | "h1" | "h2" | "h3" | "strong";
  size?: "xs" | "caption" | "sm" | "md" | "base" | "lg" | "xl" | "kpi" | "stat" | "figure" | "subhead" | "display" | "reply" | "heading" | "title" | "dialog";
  tone?: Tone;
  color?: string | undefined;
  weight?: 400 | 500 | 600 | undefined;
  mono?: boolean;
  italic?: boolean;
  numeric?: boolean;
  truncate?: boolean;
  narrow?: "wrap" | "below" | undefined;
  dense?: boolean;
  grow?: boolean;
  width?: string | undefined;
  minWidth?: string | undefined;
  align?: "start" | undefined;
  maxWidthCss?: string | undefined;
  title?: string | undefined;
  wrap?: "normal" | "pre" | "nowrap" | "words" | "anywhere";
  loose?: boolean;
  aside?: boolean;
  fontSize?: string | undefined;
  lineHeight?: string | undefined;
  leading?: "default" | "body" | "tight";
  tracking?: "default" | "tight" | "loose";
  paddingCss?: string | undefined;
  gapCss?: string | undefined;
  role?: "status" | "alert" | undefined;
  children: Snippet;
}

let {
  id,
  fid = undefined,
  as = "span",
  size = "base",
  tone = "tx",
  color = undefined,
  weight = undefined,
  mono = false,
  italic = false,
  numeric = false,
  truncate = false,
  narrow = undefined,
  dense = false,
  grow = false,
  width,
  minWidth,
  align = undefined,
  maxWidthCss,
  title,
  wrap = "normal",
  loose = false,
  aside = false,
  fontSize = undefined,
  lineHeight = undefined,
  leading = "default",
  tracking = "default",
  paddingCss = undefined,
  gapCss = undefined,
  role = undefined,
  children,
}: Props = $props();
</script>

<svelte:element
  this={as}
  {id}
  data-fid={fid}
  {title}
  {role}
  style:color={color === "" ? undefined : color}
  style:width={width}
  style:min-width={minWidth}
  style:text-align={align}
  style:max-width={maxWidthCss}
  style:font-size={fontSize}
  style:line-height={lineHeight}
  style:padding={paddingCss}
  style:display={gapCss === undefined ? (paddingCss === undefined ? undefined : "block") : "flex"}
  style:flex-direction={gapCss === undefined ? undefined : "column"}
  style:gap={gapCss}
  class="text"
  class:mono
  class:italic
  class:numeric
  class:truncate
  class:dense
  class:grow
  class:loose
  class:aside
  data-size={size}
  data-tone={tone}
  data-weight={weight}
  data-wrap={wrap}
  data-narrow={narrow}
  data-leading={leading === "default" ? undefined : leading}
  data-tracking={tracking === "default" ? undefined : tracking}
>
  {@render children()}
</svelte:element>

<style>
  .text {
    margin: 0;
    font-size: var(--fs-13);
    line-height: 1.45;
    min-width: 0;
  }

  .text[data-size="xs"] {
    font-size: var(--fs-11);
  }

  .text.grow {
    flex: 1;
  }

  .text.loose {
    line-height: 1.55;
  }

  .text.aside {
    margin-left: var(--space-6);
  }

  .text[data-size="caption"] {
    font-size: var(--fs-11-5);
  }

  .text[data-size="sm"] {
    font-size: var(--fs-12);
  }

  .text[data-size="md"] {
    font-size: var(--fs-12-5);
  }

  .text[data-size="lg"] {
    font-size: var(--fs-16);
    line-height: 1.6;
  }

  .text[data-leading="body"] {
    line-height: 1.45;
  }

  .text[data-leading="tight"] {
    line-height: 1.3;
  }

  .text[data-tracking="tight"] {
    letter-spacing: -0.01em;
  }

  .text[data-tracking="loose"] {
    letter-spacing: 0.02em;
  }

  .text[data-size="xl"] {
    font-size: var(--fs-20);
    line-height: 1.3;
    letter-spacing: -0.015em;
  }

  .text[data-size="kpi"] {
    font-size: var(--fs-18);
    line-height: 1.45;
    letter-spacing: -0.02em;
  }

  .text[data-size="stat"] {
    font-size: var(--fs-18);
    line-height: 1.45;
  }

  .text[data-size="figure"] {
    font-size: var(--fs-17);
    line-height: 1.45;
  }

  .text[data-size="subhead"] {
    font-size: var(--fs-15);
  }

  .text[data-size="display"] {
    font-size: var(--fs-24);
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .text[data-size="heading"] {
    font-size: var(--fs-19);
    letter-spacing: -0.015em;
  }

  .text[data-size="dialog"] {
    font-size: var(--fs-14);
  }

  .text[data-size="title"] {
    font-size: var(--fs-18);
    letter-spacing: -0.015em;
  }

  .text[data-size="reply"] {
    font-size: var(--fs-13-5);
    line-height: 1.6;
  }

  .text[data-weight="400"] {
    font-weight: 400;
  }

  .text[data-weight="500"] {
    font-weight: 500;
  }

  .text[data-weight="600"] {
    font-weight: 600;
  }

  .text[data-wrap="pre"] {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .text[data-wrap="words"] {
    white-space: normal;
  }

  .text[data-wrap="anywhere"] {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .text[data-wrap="nowrap"] {
    white-space: nowrap;
    flex-shrink: 0;
  }

  .mono {
    font-family: var(--mono);
    font-size: 0.92em;
  }

  .italic {
    font-style: italic;
  }

  .numeric {
    font-variant-numeric: tabular-nums;
  }

  .truncate {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  @media (max-width: 560px) {
    .text[data-narrow] {
      white-space: normal;
      overflow: visible;
    }

    .text[data-narrow="below"] {
      order: 1;
      flex-basis: 100%;
    }
  }

  .text.dense {
    line-height: 1.2;
  }
</style>
