<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  icon?: IconGlyph;
  children: Snippet;
}

let { icon, children }: Props = $props();
</script>

<div class="note" class:marked={icon !== undefined}>{#if icon}<Icon glyph={icon} size={14} tone="di" />{/if}{@render children()}</div>

<style>
  .note {
    min-height: 44px;
    padding: var(--space-8) var(--space-14);
    display: flex;
    align-items: center;
    border-radius: 10px;
    border: 1px dashed var(--line2);
    color: var(--mu);
    font-size: var(--fs-12-5);
  }

  .note.marked {
    gap: var(--space-12);
  }
</style>
