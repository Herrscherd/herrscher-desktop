<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  trailing?: Snippet | undefined;
  children: Snippet;
}

let { glyph, trailing = undefined, children }: Props = $props();
</script>

<li class="tool">
  <span class="glyph"><Icon {glyph} size={12} /></span>
  <span class="label">{@render children()}</span>
  {#if trailing !== undefined}
    <span class="trailing">{@render trailing()}</span>
  {/if}
</li>

<style>
  .tool {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: 24px;
    color: var(--mu);
    font-size: var(--fs-12);
    line-height: 1.55;
  }

  .glyph {
    display: inline-flex;
    flex: none;
    color: var(--di);
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .trailing {
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
    font-variant-numeric: tabular-nums;
  }
</style>
