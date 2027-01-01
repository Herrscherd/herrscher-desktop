<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props extends Fidable {
  glyph: IconGlyph;
  tone?: "mu" | "warn";
  expanded: boolean;
  controls: string;
  title?: string | undefined;
  onclick: () => void;
  children: Snippet;
}

let { glyph, tone = "mu", expanded, controls, title = undefined, onclick, fid = undefined, children }: Props = $props();
</script>

<button
  type="button"
  class="trigger"
  data-tone={tone}
  data-fid={fid}
  aria-haspopup="dialog"
  aria-expanded={expanded}
  aria-controls={controls}
  {title}
  {onclick}
>
  <Icon {glyph} size={12} />
  {@render children()}
</button>

<style>
  .trigger {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    height: var(--space-20);
    padding: 0 var(--space-6);
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--mu);
    font: inherit;
    font-size: var(--fs-12);
    white-space: nowrap;
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .trigger[data-tone="warn"] {
    color: var(--warn);
  }

  .trigger:hover {
    background: var(--hover);
  }

  .trigger[aria-expanded="true"] {
    background: var(--tile);
  }
</style>
