<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  size?: "sm" | "md";
  glyphSize?: 11 | 12 | 13 | 14 | 15 | 16 | undefined;
  active?: boolean;
  expanded?: boolean | undefined;
  expandedFill?: boolean;
  controls?: string | undefined;
  popup?: "dialog" | "listbox" | undefined;
  disabled?: boolean;
  blocked?: string | undefined;
  marked?: boolean;
  variant?: "plain" | "send" | "stop";
  tone?: "di" | "mu";
  type?: "button" | "submit";
  onclick?: () => void;
  element?: HTMLButtonElement | undefined;
}

let {
  glyph,
  label,
  size = "md",
  glyphSize = undefined,
  active = false,
  expanded,
  expandedFill = true,
  controls,
  popup,
  disabled = false,
  blocked = undefined,
  marked = false,
  variant = "plain",
  tone = "di",
  type = "button",
  onclick,
  element = $bindable(),
}: Props = $props();
const defaultGlyphSize = $derived(variant === "stop" ? 11 : size === "sm" ? 13 : 15);
</script>

<button
  bind:this={element}
  class="icon-button"
  class:active={active || (expandedFill && expanded === true)}
  class:marked
  data-size={size}
  data-variant={variant}
  data-tone={tone}
  aria-label={label}
  aria-pressed={active ? true : undefined}
  aria-expanded={expanded}
  aria-controls={controls}
  aria-haspopup={popup}
  title={blocked ?? label}
  {type}
  disabled={disabled || blocked !== undefined}
  {onclick}
>
  <Icon {glyph} size={glyphSize ?? defaultGlyphSize} strokeWidth={variant === "send" ? 2.25 : 1.75} />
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
  .icon-button[data-tone="mu"] {
    color: var(--mu);
  }

  .icon-button:disabled {
    opacity: var(--disabled-opacity, 0.45);
    cursor: default;
  }

  .icon-button[data-variant="plain"]:disabled {
    opacity: 1;
    color: var(--disabled-ink, var(--rail-add));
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

  .active {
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
    color: var(--on-fg);
  }

  .icon-button[data-variant="stop"]:hover:enabled {
    background: var(--tx);
    color: var(--on-fg);
  }

  .marked {
    position: relative;
  }

  .marked::after {
    content: "";
    position: absolute;
    top: 5px;
    right: 5px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--pri);
    box-shadow: 0 0 0 2px var(--sb);
  }

  .icon-button[data-variant="stop"] :global(svg) {
    fill: currentColor;
    stroke: none;
  }

</style>
