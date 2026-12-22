<script lang="ts">
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { Star } from "./icons";
import PixelStage from "./PixelStage.svelte";
import type { VerdictTone } from "./tone";
import VerdictDot from "./VerdictDot.svelte";

interface Props extends Fidable {
  name: string;
  description: string;
  src: string | undefined;
  natural?: { width: number; height: number } | undefined;
  verdict?: VerdictTone | undefined;
  rating?: number;
  selected?: boolean | undefined;
  proposal?: { verdict: VerdictTone; text: string } | undefined;
  onclick?: (() => void) | undefined;
}

let {
  name,
  description,
  src,
  natural,
  verdict,
  rating = 0,
  selected,
  proposal,
  onclick,
  fid = undefined,
}: Props = $props();
</script>

<button class="card" class:selected type="button" aria-label={description} aria-pressed={selected} disabled={onclick === undefined} data-fid={fid} {onclick}>
  <PixelStage {src} alt="" {natural} frame="card">
    {#if verdict !== undefined}
      <span class="corner"><VerdictDot {verdict} halo /></span>
    {/if}
    {#if rating > 0}
      <span class="rating">
        <span class="star"><Icon glyph={Star} size={10} /></span>
        {rating}
      </span>
    {/if}
    {#if proposal !== undefined}
      <span class="proposal" data-verdict={proposal.verdict}>
        <VerdictDot verdict={proposal.verdict} />
        <span class="reason">{proposal.text}</span>
      </span>
    {/if}
  </PixelStage>
  <span class="foot"><span class="name">{name}</span></span>
</button>

<style>
  .card {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--r-md);
    background: var(--card);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color var(--motion) ease-out;
  }

  .card:disabled {
    cursor: default;
  }

  .card:hover:enabled {
    border-color: var(--line2);
  }

  .card.selected {
    border-color: transparent;
    box-shadow: 0 0 0 1px var(--bank-selected);
  }

  .corner {
    position: absolute;
    top: 8px;
    left: 8px;
    display: flex;
  }

  .rating {
    position: absolute;
    top: 5px;
    right: 7px;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--fs-10-5);
    font-variant-numeric: tabular-nums;
    color: var(--title);
  }

  .star {
    display: flex;
    color: var(--bank-star);
  }

  .proposal {
    position: absolute;
    right: 6px;
    bottom: 6px;
    left: 6px;
    height: 20px;
    padding: 0 var(--space-6);
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    font-size: var(--fs-11);
    font-weight: 500;
    white-space: nowrap;
    color: var(--tx);
    background: var(--bank-proposal);
    box-shadow: inset 0 0 0 1px var(--bank-unreviewed-edge);
  }

  .proposal[data-verdict="keep"] {
    box-shadow: inset 0 0 0 1px var(--bank-keep-edge);
  }

  .proposal[data-verdict="maybe"] {
    box-shadow: inset 0 0 0 1px var(--bank-maybe-edge);
  }

  .proposal[data-verdict="reject"] {
    box-shadow: inset 0 0 0 1px var(--bank-reject-edge);
  }

  .reason {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .foot {
    height: 30px;
    padding: 0 var(--space-8);
    border-top: 1px solid var(--line);
    display: flex;
    align-items: center;
  }

  .name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--mono);
    font-size: var(--fs-11);
    color: var(--title);
  }
</style>
