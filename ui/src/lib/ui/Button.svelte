<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  variant?: "primary" | "accent" | "outline" | "ghost" | "secondary" | "danger";
  size?: "sm" | "md";
  icon?: IconGlyph;
  iconEnd?: IconGlyph;
  disabled?: boolean;
  type?: "button" | "submit";
  onclick?: () => void;
  children: Snippet;
}

let {
  variant = "outline",
  size = "md",
  icon,
  iconEnd,
  disabled = false,
  type = "button",
  onclick,
  children,
}: Props = $props();
</script>

<button class="button" data-variant={variant} data-size={size} {type} {disabled} {onclick}>
  {#if icon}
    <Icon glyph={icon} size={size === "sm" ? 14 : 16} />
  {/if}
  {@render children()}
  {#if iconEnd}
    <Icon glyph={iconEnd} size={size === "sm" ? 14 : 16} />
  {/if}
</button>

<style>
  .button {
    height: 28px;
    padding: 0 10px;
    border: 0;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: none;
    font: 500 12.5px / 1 var(--font);
    white-space: nowrap;
    color: var(--tx);
    background: none;
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out,
      box-shadow var(--motion) ease-out;
  }

  .button[data-size="sm"] {
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    font-size: 12px;
  }

  .button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .button[data-variant="primary"] {
    background: var(--fg);
    color: #0a0a0a;
  }

  .button[data-variant="primary"]:hover:enabled {
    background: #fff;
  }

  .button[data-variant="accent"] {
    background: var(--pri);
    color: #fff;
  }

  .button[data-variant="accent"]:hover:enabled {
    background: var(--pri-hover);
  }

  .button[data-variant="outline"] {
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .button[data-variant="ghost"] {
    color: var(--mu);
    font-weight: 400;
  }

  .button[data-variant="outline"]:hover:enabled,
  .button[data-variant="ghost"]:hover:enabled {
    background: var(--hover);
  }

  .button[data-variant="secondary"] {
    background: rgba(255, 255, 255, 0.07);
  }

  .button[data-variant="secondary"]:hover:enabled {
    background: rgba(255, 255, 255, 0.1);
  }

  .button[data-variant="danger"] {
    color: #fca5a5;
    box-shadow: inset 0 0 0 1px rgba(248, 113, 113, 0.3);
  }

  .button[data-variant="danger"]:hover:enabled {
    background: rgba(248, 113, 113, 0.08);
  }
</style>
