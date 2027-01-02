<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import type { Hue } from "./hue";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props extends Fidable {
  tone?: "neutral" | "ok" | "warn" | "err" | "info" | "agent" | "strong";
  size?: "md" | "xs" | "mini";
  outline?: boolean;
  mono?: boolean;
  icon?: IconGlyph | undefined;
  iconSize?: 10 | 11 | 12;
  iconStrokeWidth?: 1.75 | 2 | 2.5;
  spin?: boolean;
  title?: string | undefined;
  spoken?: string | undefined;
  height?: string | undefined;
  padding?: string | undefined;
  hue?: Hue | undefined;
  leading?: "default" | "tight";
  children: Snippet;
}

let {
  fid = undefined,
  tone = "neutral",
  size = "md",
  outline = false,
  mono = false,
  icon,
  iconSize = 12,
  iconStrokeWidth = 1.75,
  spin = false,
  title,
  spoken = undefined,
  height = undefined,
  padding = undefined,
  hue = undefined,
  leading = "default",
  children,
}: Props = $props();
</script>

<span
  class="chip"
  class:mono
  data-fid={fid}
  data-variant={tone}
  data-size={size}
  data-hue={hue}
  data-outline={outline || undefined}
  data-leading={leading === "tight" ? leading : undefined}
  style:height={height}
  style:padding={padding}
  style:--chip-tint={hue === undefined ? undefined : `var(--hue-${hue}-tint)`}
  style:--chip-ink={hue === undefined ? undefined : `var(--hue-${hue}-soft)`}
  {title}
>
  {#if icon}
    <Icon glyph={icon} size={iconSize} strokeWidth={iconStrokeWidth} {spin} />
  {/if}
  {#if spoken === undefined}
    {@render children()}
  {:else}
    <span aria-hidden="true">{@render children()}</span>
    <span class="spoken">{spoken}</span>
  {/if}
</span>

<style>
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .chip {
    height: 19px;
    padding: 0 var(--space-6);
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    flex: none;
    font-size: var(--fs-11);
    font-weight: 500;
    white-space: nowrap;
    background: var(--chip);
    color: var(--mu);
  }

  .chip[data-leading="tight"] {
    line-height: 1.3;
  }

  .chip[data-outline] {
    background: none;
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .chip[data-size="xs"] {
    height: 17px;
    padding: 0 var(--space-5);
    font-size: var(--fs-10);
  }

  .chip[data-size="mini"] {
    height: var(--size-15);
    padding: 0 var(--space-4);
    font-size: var(--fs-9-5);
    line-height: 1.4;
  }

  .chip[data-variant="ok"] {
    background: var(--ok-tint);
    color: var(--ok-soft);
  }

  .chip[data-variant="warn"] {
    background: var(--warn-tint);
    color: var(--warn-soft);
  }

  .chip[data-variant="err"] {
    background: var(--err-tint);
    color: var(--err-soft);
  }

  .chip[data-variant="info"] {
    background: var(--info-tint);
    color: var(--info-soft);
  }

  .chip[data-variant="agent"] {
    background: var(--agent-tint);
    color: var(--agent-soft);
  }

  .chip[data-variant="strong"] {
    background: var(--secondary-hover);
    color: var(--title);
  }

  .chip.mono {
    font-family: var(--mono);
  }

  .chip[data-hue] {
    background: var(--chip-tint);
    color: var(--chip-ink);
  }
</style>
