<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  tone?: "neutral" | "ok" | "warn" | "err" | "info" | "agent";
  size?: "md" | "xs";
  outline?: boolean;
  icon?: IconGlyph | undefined;
  iconSize?: 10 | 11 | 12;
  spin?: boolean;
  title?: string | undefined;
  height?: string | undefined;
  padding?: string | undefined;
  fill?: string | undefined;
  ink?: string | undefined;
  accent?: string | undefined;
  leading?: "default" | "tight";
  children: Snippet;
}

let {
  tone = "neutral",
  size = "md",
  outline = false,
  icon,
  iconSize = 12,
  spin = false,
  title,
  height = undefined,
  padding = undefined,
  fill = undefined,
  ink = undefined,
  accent = undefined,
  leading = "default",
  children,
}: Props = $props();
</script>

<span
  class="chip"
  data-variant={tone}
  data-size={size}
  data-outline={outline || undefined}
  data-leading={leading === "tight" ? leading : undefined}
  style:height={height}
  style:padding={padding}
  style:background={fill}
  style:color={ink}
  style:--agent-tint={accent ? `color-mix(in srgb, ${accent} 12%, transparent)` : undefined}
  style:--agent-soft={accent || undefined}
  {title}
>
  {#if icon}
    <Icon glyph={icon} size={iconSize} {spin} />
  {/if}
  {@render children()}
</span>

<style>
  .chip {
    height: 19px;
    padding: 0 6px;
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    font-size: 11px;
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
    padding: 0 5px;
    font-size: 10px;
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
</style>
