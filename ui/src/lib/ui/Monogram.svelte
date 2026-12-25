<script lang="ts">
import type { Hue } from "./hue";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { ColorToken } from "./token";

interface BaseProps {
  letter?: string;
  glyph?: IconGlyph;
  size?: "xxs" | "xs" | "sm" | "option" | "mini" | "mark" | "note" | "logo" | "bar" | "row" | "agent" | "md" | "lg" | "card" | "xl";
  tone?: "tile" | "avatar" | "project" | "account" | "skill";
  tint?: ColorToken | undefined;
  ring?: boolean;
  leading?: string | undefined;
  glyphSize?: 8 | 10 | 12 | 13 | 15 | 16;
  title?: string | undefined;
}

type Props = BaseProps & ({ fill?: ColorToken | undefined; hue?: never } | { hue?: Hue | undefined; fill?: never });

let {
  letter = "",
  glyph,
  size = "md",
  tone = "tile",
  fill = undefined,
  hue = undefined,
  tint = undefined,
  ring = true,
  leading = undefined,
  glyphSize = 10,
  title = undefined,
}: Props = $props();
</script>

<span
  class="monogram"
  data-size={size}
  data-tone={tone}
  style:background={hue === undefined ? fill : `var(--hue-${hue})`}
  style:color={tint}
  style:line-height={leading}
  style:box-shadow={ring ? undefined : "none"}
  {title}
  aria-hidden="true"
>
  {#if glyph === undefined}
    {letter}
  {:else}
    <Icon {glyph} size={glyphSize} />
  {/if}
</span>

<style>
  .monogram {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    font: 500 var(--fs-12) / 1 var(--font);
    color: var(--tx);
    background: var(--tile);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .monogram[data-size="xxs"] {
    width: 18px;
    height: 18px;
    font-size: var(--fs-8);
    font-weight: 600;
  }

  .monogram[data-size="xs"] {
    width: 18px;
    height: 18px;
    font-size: var(--fs-9-5);
  }

  .monogram[data-size="sm"] {
    width: 16px;
    height: 16px;
    font-size: var(--fs-10);
  }

  .monogram[data-size="option"] {
    width: 16px;
    height: 16px;
    font-size: var(--fs-9-5);
  }

  .monogram[data-size="bar"] {
    width: 20px;
    height: 20px;
    font-size: var(--fs-9-5);
  }

  .monogram[data-size="row"] {
    width: 22px;
    height: 22px;
    font-size: var(--fs-9-5);
  }

  .monogram[data-size="agent"] {
    width: 22px;
    height: 22px;
    font-size: var(--fs-11);
  }

  .monogram[data-size="mini"] {
    width: 14px;
    height: 14px;
    font-size: var(--fs-6);
  }

  .monogram[data-size="mark"] {
    width: 13px;
    height: 13px;
    font-size: var(--fs-7);
  }

  .monogram[data-size="logo"] {
    width: 12px;
    height: 12px;
    font-size: var(--fs-6);
  }

  .monogram[data-size="note"] {
    width: 11px;
    height: 11px;
    font-size: var(--fs-6);
  }

  .monogram[data-size="lg"] {
    width: 28px;
    height: 28px;
    font-size: var(--fs-10);
  }

  .monogram[data-size="card"] {
    width: 30px;
    height: 30px;
    font-size: var(--fs-11);
  }

  .monogram[data-size="xl"] {
    width: 40px;
    height: 40px;
    font-size: var(--fs-13);
  }

  .monogram[data-tone="skill"] {
    border-radius: 8px;
    font-weight: 600;
    letter-spacing: 0.02em;
    background: var(--strong-fill);
    box-shadow: inset 0 0 0 1px var(--monogram-edge);
  }

  .monogram[data-tone="avatar"] {
    color: var(--mu);
    background: var(--avatar);
    box-shadow: inset 0 0 0 1px var(--avatar-edge);
  }

  .monogram[data-tone="account"] {
    color: var(--on-fg);
    font-weight: 600;
    box-shadow: none;
  }

  .monogram[data-tone="project"] {
    border-radius: 4px;
    font: 600 var(--fs-8) / 1 var(--font);
    letter-spacing: 0.02em;
    color: var(--title);
    background: var(--tile);
    box-shadow: none;
  }
</style>
