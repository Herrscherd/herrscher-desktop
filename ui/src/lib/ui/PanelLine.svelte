<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import type { Tone, VerdictTone } from "./tone";
import VerdictDot from "./VerdictDot.svelte";

interface Props {
  kind: "journal" | "step" | "tally";
  glyph?: IconGlyph | undefined;
  tone?: Tone;
  verdict?: VerdictTone | undefined;
  end?: string;
  children: Snippet;
}

let { kind, glyph, tone = "mu", verdict, end = "", children }: Props = $props();
</script>

<div class="line" data-kind={kind}>
  {#if verdict !== undefined}
    <VerdictDot {verdict} />
  {:else if glyph !== undefined}
    <span class="mark"><Icon {glyph} size={kind === "journal" ? 12 : 13} {...kind === "tally" ? { strokeTone: "mu" } : { tone }} /></span>
  {/if}
  <span class="text">{@render children()}</span>
  <span class="end">{end}</span>
</div>

<style>
  .line {
    height: 26px;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font-size: var(--fs-12-5);
  }

  .line[data-kind="journal"] {
    height: 24px;
    font-size: var(--fs-11-5);
  }

  .line[data-kind="tally"] {
    font-size: var(--fs-12);
  }

  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .line[data-kind="step"] .mark {
    flex: 0 1 auto;
    width: 16px;
    height: 16px;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--mu);
  }

  .end {
    flex: none;
    font-size: var(--fs-11);
    color: var(--di);
  }

  .line[data-kind="step"] .end {
    flex: 0 1 auto;
    font-variant-numeric: tabular-nums;
  }

  .line[data-kind="tally"] .end {
    font-size: inherit;
    font-variant-numeric: tabular-nums;
    color: var(--fg);
  }
</style>
