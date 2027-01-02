<script lang="ts">
import type { Snippet } from "svelte";
import DisclosureChevron from "./DisclosureChevron.svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

interface Props extends Fidable {
  variant?: "primary" | "accent" | "outline" | "strong" | "ghost" | "ghostText" | "secondary" | "danger" | "plain";
  size?: "sm" | "md" | "item" | "row" | "account" | "menu";
  icon?: IconGlyph | undefined;
  iconSize?: 12 | 13 | 14 | 16;
  iconStrokeWidth?: 1.75 | 2;
  iconEndSize?: 11 | 12 | undefined;
  iconEndTone?: Tone | undefined;
  loose?: boolean;
  iconBleed?: boolean;
  insetStart?: boolean;
  gap?: 4 | 5 | 6 | undefined;
  iconEnd?: IconGlyph | undefined;
  disclosureOpen?: boolean | undefined;
  truncate?: boolean;
  grow?: boolean;
  width?: number | undefined;
  disabled?: boolean;
  locked?: boolean;
  blocked?: string | undefined;
  block?: boolean;
  type?: "button" | "submit";
  onclick?: () => void;
  label?: string | undefined;
  title?: string | undefined;
  expanded?: boolean | undefined;
  controls?: string | undefined;
  popup?: "dialog" | "listbox" | undefined;
  pressed?: boolean | undefined;
  pressedFill?: boolean;
  description?: string | undefined;
  keyshortcuts?: string | undefined;
  element?: HTMLButtonElement | undefined;
  children: Snippet;
}

let {
  variant = "outline",
  size = "md",
  icon,
  iconSize,
  iconStrokeWidth = 1.75,
  iconEndSize = undefined,
  iconEndTone = undefined,
  loose = false,
  iconBleed = false,
  insetStart = false,
  gap = undefined,
  iconEnd,
  disclosureOpen,
  truncate = false,
  grow = false,
  width,
  disabled = false,
  locked = false,
  blocked = undefined,
  block = false,
  type = "button",
  onclick,
  label,
  title,
  expanded,
  controls,
  popup,
  pressed,
  pressedFill = true,
  description,
  keyshortcuts,
  element = $bindable(),
  fid = undefined,
  children,
}: Props = $props();

const glyphSize = $derived(iconSize ?? (size === "md" ? 16 : 14));
const uid = $props.id();
const descriptionId = `${uid}-description`;
</script>

<button
  bind:this={element}
  class="button"
  data-variant={variant}
  data-size={size}
  class:grow
  class:loose
  class:iconBleed
  class:insetStart
  class:truncate
  class:block
  style:width={width === undefined ? undefined : `${width}px`}
  style:gap={gap === undefined ? undefined : `${gap}px`}
  {type}
  disabled={disabled || blocked !== undefined}
  onclick={locked ? undefined : onclick}
  aria-disabled={locked || undefined}
  aria-label={label}
  title={blocked ?? title}
  aria-expanded={expanded}
  aria-controls={controls}
  aria-haspopup={popup}
  aria-pressed={pressed}
  aria-keyshortcuts={keyshortcuts}
  aria-describedby={description === undefined || blocked !== undefined ? undefined : descriptionId}
  data-pressed-fill={pressedFill}
  data-fid={fid}
>
  {#if icon}
    <Icon glyph={icon} size={glyphSize} strokeWidth={iconStrokeWidth} />
  {/if}
  {@render children()}
  {#if disclosureOpen !== undefined}
    <DisclosureChevron open={disclosureOpen} size={glyphSize} />
  {:else if iconEnd}
    <Icon glyph={iconEnd} size={iconEndSize ?? glyphSize} tone={iconEndTone} />
  {/if}
  {#if description !== undefined}
    <span id={descriptionId} hidden>{description}</span>
  {/if}
</button>

<style>
  .button.grow {
    flex: 1 1 auto;
    justify-content: center;
  }

  .button {
    height: 28px;
    padding: 0 var(--space-10);
    border: 0;
    border-radius: var(--r-sm);
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    flex: none;
    font: 500 var(--fs-12-5) / 1.45 var(--font);
    font-feature-settings: inherit;
    white-space: nowrap;
    color: var(--tx);
    background: none;
    cursor: pointer;
    --tight-inset: -3px;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out,
      box-shadow var(--motion) ease-out;
  }

  .button[data-size="sm"] {
    height: 24px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    font-size: var(--fs-12);
    --tight-inset: -2px;
  }

  .button:is([data-size="item"], [data-size="row"], [data-size="account"], [data-size="menu"]) {
    width: 100%;
    height: 36px;
    padding: 0 var(--space-8);
    border-radius: 6px;
    justify-content: flex-start;
    gap: var(--space-8);
    font-size: var(--fs-12-5);
    font-weight: 400;
    text-align: left;
  }

  .button[data-size="item"] {
    height: 30px;
  }

  .button[data-size="row"] {
    height: 34px;
  }

  .button[data-size="menu"] {
    height: var(--size-40);
  }

  .button.truncate {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    justify-content: flex-start;
  }

  .button.block {
    width: 100%;
    justify-content: center;
  }

  .button.loose {
    line-height: var(--lh-17-4);
  }

  .button:is([data-size="md"], [data-size="sm"]) > :global(:is(.icon, .mark, .ink):first-child) {
    margin-left: var(--tight-inset);
  }

  .button:is([data-size="md"], [data-size="sm"]) > :global(:is(.icon, .mark, .ink):nth-last-child(1 of :not([hidden]))) {
    margin-right: var(--tight-inset);
  }

  .button.insetStart {
    padding-left: var(--space-6);
  }

  .button.iconBleed > :global(.icon) {
    margin: 0 calc(var(--space-2) * -1);
  }

  .button:disabled {
    opacity: var(--disabled-opacity, 0.45);
    cursor: default;
  }

  .button[data-variant="primary"] {
    background: var(--fg);
    color: var(--on-fg);
    --kbd-ink: var(--kbd-on-fill);
  }

  .button[data-variant="primary"]:hover:enabled {
    background: var(--fg-hover);
  }

  .button[data-variant="accent"] {
    background: var(--pri);
    color: var(--on-pri);
    --kbd-ink: var(--kbd-on-fill);
  }

  .button[data-variant="accent"]:hover:enabled {
    background: var(--pri-hover);
  }

  .button[data-variant="outline"] {
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .button[data-variant="outline"][aria-expanded="true"] {
    background: var(--active);
  }

  .button[data-variant="strong"] {
    box-shadow: inset 0 0 0 1px var(--strong-edge);
    background: var(--strong-fill);
  }

  .button[data-variant="strong"]:hover:enabled {
    background: var(--strong-hover);
  }

  .button[data-variant="ghost"] {
    color: var(--ghost-ink, var(--mu));
    font-weight: 400;
  }

  .button[data-variant="ghost"][aria-haspopup][aria-expanded="true"] {
    color: var(--fg);
    background: var(--active);
  }

  .button[data-variant="ghostText"] {
    color: var(--tx);
    font-weight: 400;
  }

  .button[data-variant="outline"]:hover:enabled,
  .button[data-variant="ghost"]:hover:enabled,
  .button[data-variant="ghostText"]:hover:enabled {
    background: var(--hover);
  }

  .button[aria-pressed="true"][data-pressed-fill="true"] {
    color: var(--fg);
    background: var(--active);
  }

  .button[data-variant="secondary"] {
    background: var(--secondary);
  }

  .button[data-variant="secondary"]:hover:enabled {
    background: var(--secondary-hover);
  }

  .button[aria-disabled="true"],
  .button[data-variant][aria-disabled="true"]:hover {
    color: var(--di);
    cursor: default;
  }

  .button[data-variant="accent"][aria-disabled="true"],
  .button[data-variant="accent"][aria-disabled="true"]:hover:enabled {
    background: var(--secondary);
  }

  .button[data-variant="danger"] {
    color: var(--err-soft);
    box-shadow: inset 0 0 0 1px var(--err-edge);
  }

  .button[data-variant="danger"]:hover:enabled {
    background: var(--err-wash);
  }

  .button[data-variant="plain"] {
    min-width: 0;
    max-width: 100%;
    height: auto;
    padding: 0;
    font-weight: 400;
    border-radius: 2px;
  }

  .button[data-variant="plain"]:is([data-size="md"], [data-size="sm"]) > :global(:is(.icon, .mark, .ink):nth-last-child(1 of :not([hidden]))) {
    margin-right: 0;
  }

  .button[data-variant="plain"]:hover:enabled {
    color: var(--fg);
    text-decoration: underline;
  }
</style>
