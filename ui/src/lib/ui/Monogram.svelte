<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  letter?: string;
  glyph?: IconGlyph;
  size?: "xs" | "sm" | "row" | "md";
  tone?: "tile" | "avatar" | "project" | "account";
  fill?: string | undefined;
}

let { letter = "", glyph, size = "md", tone = "tile", fill = undefined }: Props = $props();
</script>

<span
  class="monogram"
  data-size={size}
  data-tone={tone}
  style:background={fill}
  aria-hidden="true"
>
  {#if glyph === undefined}
    {letter}
  {:else}
    <Icon {glyph} size={10} />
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
    font: 500 12px / 1 var(--font);
    color: var(--tx);
    background: var(--tile);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .monogram[data-size="xs"] {
    width: 18px;
    height: 18px;
    font-size: 9.5px;
  }

  .monogram[data-size="sm"] {
    width: 16px;
    height: 16px;
    font-size: 10px;
  }

  .monogram[data-size="row"] {
    width: 22px;
    height: 22px;
    font-size: 10px;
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
    font: 600 8px / 1 var(--font);
    letter-spacing: 0.02em;
    color: var(--title);
    background: var(--tile);
    box-shadow: none;
  }
</style>
