<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  tone?: "neutral" | "warn" | "err";
  grow?: boolean;
  fill?: boolean;
  dense?: boolean;
  flush?: boolean;
  bare?: boolean;
  snug?: boolean;
  clip?: boolean;
  block?: boolean;
  surface?: "card" | "raised";
  label?: string;
  header?: Snippet | undefined;
  wrapHead?: boolean;
  paddingCss?: string | undefined;
  gapCss?: string | undefined;
  fontSize?: string | undefined;
  children: Snippet;
}

let {
  fid = undefined,
  tone = "neutral",
  grow = false,
  fill = false,
  dense = false,
  flush = false,
  bare = false,
  snug = false,
  clip = false,
  block = false,
  surface = "card",
  label,
  header,
  wrapHead = false,
  paddingCss = undefined,
  gapCss = undefined,
  fontSize = undefined,
  children,
}: Props = $props();
const group = $derived(label === undefined ? {} : { role: "group", "aria-label": label });
</script>

<div class="card" class:body={!header} class:grow class:fill class:dense class:flush class:bare class:snug class:clip class:block data-fid={fid} data-variant={tone} data-surface={surface === "raised" ? surface : undefined} style:font-size={fontSize} style:padding={header ? undefined : paddingCss} style:gap={header ? undefined : gapCss} {...group}>
  {#if header}
    <div class="head" class:wrap={wrapHead}>{@render header()}</div>
    <div class="body" style:padding={paddingCss} style:gap={gapCss}>{@render children()}</div>
  {:else}
    {@render children()}
  {/if}
</div>

<style>
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    min-width: 0;
  }

  .card.grow {
    flex: 1 1 0;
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

  .card[data-variant="err"] {
    border-color: var(--err-edge);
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
    padding-block: var(--space-5);
  }

  .body {
    padding: var(--space-12) var(--space-14);
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  .card.dense.body,
  .card.dense > .body {
    padding: var(--space-10) var(--space-12);
    gap: var(--space-4);
  }

  .card.flush.body,
  .card.flush > .body {
    padding: var(--space-4) var(--space-14);
    gap: 0;
  }

  .card.clip {
    overflow: hidden;
  }

  .card.snug.body,
  .card.snug > .body {
    padding: 0 var(--space-10);
    font-size: var(--fs-12);
  }

  .card.bare.body,
  .card.bare > .body {
    padding: 0;
    gap: 0;
  }

  .card.block.body,
  .card.block > .body {
    display: block;
    gap: normal;
  }

  .card.fill > .body {
    flex: 1 1 auto;
  }
</style>
