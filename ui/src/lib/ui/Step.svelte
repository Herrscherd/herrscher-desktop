<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { Tone } from "./tone";

interface Props {
  glyph: IconGlyph;
  tone?: Tone;
  spin?: boolean;
  aside?: Snippet;
  children: Snippet;
}

let { glyph, tone = "di", spin = false, aside, children }: Props = $props();
</script>

<div class="step">
  <span class="glyph"><Icon {glyph} size={13} {tone} {spin} /></span>
  <span class="label">{@render children()}</span>
  {#if aside}
    <span class="aside">{@render aside()}</span>
  {/if}
</div>

<style>
  .step {
    min-height: 26px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font-size: var(--fs-12-5);
    color: var(--tx);
    min-width: 0;
  }

  .glyph {
    flex: none;
    width: 16px;
    display: flex;
    justify-content: center;
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mu);
  }

  .aside {
    flex: none;
    font-size: var(--fs-11);
    color: var(--di);
    font-variant-numeric: tabular-nums;
  }
</style>
