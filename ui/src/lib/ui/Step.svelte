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
  <Icon {glyph} size={14} {tone} {spin} />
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
    gap: 8px;
    font-size: 12.5px;
    color: var(--tx);
    min-width: 0;
  }

  .label {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .aside {
    flex: none;
    font-size: 11.5px;
    color: var(--di);
    font-variant-numeric: tabular-nums;
  }
</style>
