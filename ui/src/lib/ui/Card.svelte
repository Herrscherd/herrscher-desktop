<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  tone?: "neutral" | "warn" | "err";
  grow?: boolean;
  basisCss?: string | undefined;
  fill?: boolean;
  dense?: boolean;
  flush?: boolean;
  bare?: boolean;
  snug?: boolean;
  clip?: boolean;
  washed?: boolean;
  row?: boolean;
  column?: boolean;
  block?: boolean;
  surface?: "card" | "raised";
  label?: string;
  header?: Snippet | undefined;
  wrapHead?: boolean;
  height?: string | undefined;
  paddingCss?: string | undefined;
  gapCss?: string | undefined;
  fontSize?: string | undefined;
  children: Snippet;
}

let {
  fid = undefined,
  tone = "neutral",
  grow = false,
  basisCss = undefined,
  fill = false,
  dense = false,
  flush = false,
  bare = false,
  snug = false,
  clip = false,
  washed = false,
  row = false,
  column = false,
  block = false,
  surface = "card",
  label,
  header,
  wrapHead = false,
  height = undefined,
  paddingCss = undefined,
  gapCss = undefined,
  fontSize = undefined,
  children,
}: Props = $props();
const paddedOutside = $derived(row || column || block || (bare && header === undefined));
const group = $derived(label === undefined ? {} : { role: "group", "aria-label": label });
</script>

<div class="card" class:grow class:fill class:dense class:flush class:bare class:snug class:clip class:washed class:row class:column class:block data-fid={fid} data-variant={tone} data-surface={surface === "raised" ? surface : undefined} style:font-size={fontSize} style:height={height} style:--card-basis={basisCss} style:padding={paddedOutside ? paddingCss : undefined} style:gap={row || column ? gapCss : undefined} {...group}>
  {#if header}
    <div class="head" class:wrap={wrapHead}>{@render header()}</div>
  {/if}
  <div class="body" style:padding={paddedOutside ? undefined : paddingCss} style:gap={row || column ? undefined : gapCss}>{@render children()}</div>
</div>

<style>
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    min-width: 0;
  }

  .card.grow {
    flex: 1 1 var(--card-basis, 0);
  }

  .card.fill {
    display: flex;
    flex-direction: column;
  }

  .card[data-surface="raised"] {
    background: var(--card-raised);
    border: 0;
    box-shadow: inset 0 0 0 1px var(--line2);
    border-radius: 8px;
  }

  .card[data-variant="warn"] {
    border-color: var(--warn-edge);
  }

  .card.washed[data-variant="warn"] {
    background: linear-gradient(180deg, var(--warn-wash), transparent 80%), var(--card);
  }

  .card[data-variant="err"] {
    border-color: var(--err-edge);
  }

  .card.washed[data-variant="err"] {
    background: linear-gradient(180deg, var(--err-faint), transparent 60%), var(--card);
  }

  .head {
    height: 38px;
    padding: 0 var(--space-10) 0 var(--space-14);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font-size: var(--fs-12-5);
    font-weight: 500;
    color: var(--fg);
  }

  .head.wrap {
    height: auto;
    min-height: 38px;
    flex-wrap: wrap;
    padding-block: var(--space-4);
  }

  .body {
    padding: var(--space-12) var(--space-14);
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  .card.dense .body {
    padding: var(--space-10) var(--space-12);
    gap: var(--space-4);
  }

  .card.flush .body {
    padding: var(--space-4) var(--space-14);
    gap: 0;
  }

  .card.row {
    display: flex;
    align-items: center;
  }

  .card.column {
    display: flex;
    flex-direction: column;
  }

  .card.row > .body,
  .card.column > .body,
  .card.block > .body {
    display: contents;
  }

  .card.clip {
    overflow: hidden;
  }

  .card.snug .body {
    padding: 0 var(--space-10);
    font-size: var(--fs-12);
  }

  .card.bare .body {
    padding: 0;
    gap: 0;
  }

  .card.fill > .body {
    flex: 1 1 auto;
  }
</style>
