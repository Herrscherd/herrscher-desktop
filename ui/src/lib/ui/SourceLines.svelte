<script lang="ts">
import type { SourceLine } from "./sourceLine";

interface Props {
  lines: readonly SourceLine[];
  changed?: readonly number[];
  quiet?: boolean;
  decorative?: boolean;
}

let { lines, changed = [], quiet = false, decorative = false }: Props = $props();

const changedSet = $derived(new Set(changed));
</script>

<div class="lines" class:quiet aria-hidden={decorative || undefined}>
  {#each lines as spans, index (index)}
    <div class="line" class:changed={changedSet.has(index + 1)}>
      <span class="bar"></span>
      <span class="number" aria-hidden="true">{index + 1}</span>
      <span class="text">{#each spans as span, at (at)}<span data-kind={span.kind}>{span.text}</span>{/each}</span>
    </div>
  {/each}
</div>

<style>
  .lines {
    font-family: var(--mono, ui-monospace, monospace);
    font-size: var(--fs-12-5);
    line-height: var(--lh-18-125);
    color: var(--diff-tx);
    tab-size: 2;
  }

  .lines.quiet {
    color: var(--mu);
    opacity: 0.5;
  }

  .line {
    display: flex;
    align-items: center;
    height: 21px;
  }

  .line.changed {
    background: var(--source-changed);
  }

  .bar {
    flex: none;
    align-self: stretch;
    width: 3px;
  }

  .line.changed .bar {
    background: var(--diff-add-sign);
  }

  .number {
    flex: none;
    box-sizing: border-box;
    width: 40px;
    padding-right: var(--space-14);
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--diff-gutter);
  }

  .text {
    padding-right: var(--space-14);
    white-space: pre;
  }

  [data-kind="title"] {
    font-weight: 600;
    color: var(--pri-soft);
  }

  [data-kind="heading"] {
    color: var(--pri-soft);
  }

  [data-kind="mark"] {
    color: var(--diff-gutter);
  }

  [data-kind="alert"] {
    color: var(--err-soft);
  }
</style>
