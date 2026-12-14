<script lang="ts">
import Chip from "./Chip.svelte";
import Monogram from "./Monogram.svelte";

interface Props {
  name: string;
  description: string;
  letter: string;
  tint: string;
  active: boolean;
  stateLabel: string;
  stateTone: "ok" | "warn" | "neutral";
  originLabel: string;
  seen: string;
  onpick: () => void;
}

let { name, description, letter, tint, active, stateLabel, stateTone, originLabel, seen, onpick }: Props = $props();
</script>

<button type="button" class="row" class:active aria-current={active ? "true" : undefined} onclick={onpick}>
  <Monogram {letter} size="lg" tone="skill" {tint} />
  <span class="body">
    <span class="title">
      <span class="name">{name}</span>
      <Chip size="xs" tone={stateTone}>{stateLabel}</Chip>
    </span>
    <span class="desc">{description}</span>
  </span>
  <span class="meta">
    <span class="origin">{originLabel}</span>
    <span class="seen">{seen}</span>
  </span>
</button>

<style>
  .row {
    width: 100%;
    min-height: 52px;
    padding: 8px 12px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 12px;
    border: 0;
    text-align: left;
    color: inherit;
    font: inherit;
    background: none;
    cursor: pointer;
    transition: background-color 150ms ease-out;
  }

  .row:hover {
    background: var(--hover);
  }

  .row.active {
    background: var(--active);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    line-height: 1.3;
  }

  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
    color: var(--fg);
  }

  .desc {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 11.5px;
    color: var(--di);
  }

  .meta {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    font-size: 11px;
  }

  .origin {
    color: var(--di);
  }

  .seen {
    color: var(--mu);
    font-variant-numeric: tabular-nums;
  }
</style>
