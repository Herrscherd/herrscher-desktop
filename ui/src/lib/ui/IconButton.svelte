<script lang="ts">
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  size?: "sm" | "md";
  active?: boolean;
  disabled?: boolean;
  variant?: "plain" | "send";
  type?: "button" | "submit";
  onclick?: () => void;
}

let {
  glyph,
  label,
  size = "md",
  active = false,
  disabled = false,
  variant = "plain",
  type = "button",
  onclick,
}: Props = $props();
</script>

<button
  class="icon-button"
  class:active
  data-size={size}
  data-variant={variant}
  aria-label={label}
  aria-pressed={active ? true : undefined}
  title={label}
  {type}
  {disabled}
  {onclick}
>
  <Icon {glyph} size={size === "sm" ? 14 : 16} />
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

  .active {
    background: var(--active);
    color: var(--fg);
  }

  .icon-button[data-variant="send"] {
    border-radius: 50%;
    background: var(--pri);
    color: #fff;
  }

  .icon-button[data-variant="send"]:hover:enabled {
    background: var(--pri-hover);
    color: #fff;
  }

</style>
