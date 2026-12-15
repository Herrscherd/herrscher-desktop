<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  size?: "sm" | "md";
  glyphSize?: 14 | 16 | undefined;
  active?: boolean;
  expanded?: boolean | undefined;
  controls?: string | undefined;
  disabled?: boolean;
  keepLook?: boolean;
  variant?: "plain" | "send" | "stop";
  type?: "button" | "submit";
  onclick?: () => void;
}

let {
  glyph,
  label,
  size = "md",
  glyphSize = undefined,
  active = false,
  expanded,
  controls,
  disabled = false,
  keepLook = false,
  variant = "plain",
  type = "button",
  onclick,
}: Props = $props();
const defaultGlyphSize = $derived(variant === "stop" ? 11 : size === "sm" ? 13 : 15);
</script>

<button
  class="icon-button"
  class:active
  class:keep-look={keepLook}
  data-size={size}
  data-variant={variant}
  aria-label={label}
  aria-pressed={active ? true : undefined}
  aria-expanded={expanded}
  aria-controls={controls}
  title={label}
  {type}
  {disabled}
  {onclick}
>
  <Icon {glyph} size={glyphSize ?? defaultGlyphSize} />
</button>

<style>
  .icon-button {
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    padding: 0;
    color: var(--di);
    background: none;
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }
  .icon-button.keep-look:disabled {
    opacity: 1;
  }

  .icon-button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .icon-button[data-size="sm"] {
    width: 24px;
    height: 24px;
    border-radius: 5px;
  }

  .icon-button:hover:enabled {
    background: var(--hover);
    color: var(--tx);
  }

  .active,
  .icon-button[aria-expanded="true"] {
    background: var(--active);
    color: var(--fg);
  }

  .icon-button[data-variant="send"] {
    border-radius: 50%;
    background: var(--pri);
    color: var(--on-pri);
  }

  .icon-button[data-variant="send"]:hover:enabled {
    background: var(--pri-hover);
    color: var(--on-pri);
  }

  .icon-button[data-variant="stop"] {
    border-radius: 50%;
    background: var(--fg);
    color: var(--bg);
  }

  .icon-button[data-variant="stop"]:hover:enabled {
    background: var(--tx);
    color: var(--bg);
  }

  .icon-button[data-variant="stop"] :global(svg) {
    fill: currentColor;
    stroke: none;
  }

</style>
