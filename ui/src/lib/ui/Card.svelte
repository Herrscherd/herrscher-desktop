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
  surface?: "card" | "raised";
  label?: string;
  header?: Snippet;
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

<div class="card" class:grow class:fill class:dense class:flush class:bare class:snug class:clip data-fid={fid} data-variant={tone} data-surface={surface === "raised" ? surface : undefined} style:padding={paddingCss} style:gap={gapCss} style:font-size={fontSize} {...group}>
  {#if header}
    <div class="head" class:wrap={wrapHead}>{@render header()}</div>
  {/if}
  <div class="body">{@render children()}</div>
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
    border-color: var(--line2);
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
    padding: 0 10px 0 14px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
  }

  .head.wrap {
    height: auto;
    min-height: 38px;
    flex-wrap: wrap;
    padding-block: 5px;
  }

  .body {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .card.dense .body {
    padding: 10px 12px;
    gap: 4px;
  }

  .card.flush .body {
    padding: 4px 14px;
    gap: 0;
  }

  .card.clip {
    overflow: hidden;
  }

  .card.snug .body {
    padding: 0 10px;
    font-size: 12px;
  }

  .card.bare .body {
    padding: 0;
    gap: 0;
  }

  .card.fill > .body {
    flex: 1 1 auto;
  }
</style>
