<script lang="ts">
import type { Snippet } from "svelte";
import { foldUnchanged, type PatchLine, splitLines } from "../../model/review";

interface Props {
  lines: PatchLine[];
  folded: boolean;
  split: boolean;
  afterLine?: Snippet<[PatchLine]>;
}

let { lines, folded, split, afterLine }: Props = $props();

const unified = $derived(folded ? foldUnchanged(lines) : lines.map((line) => ({ kind: "line" as const, line })));
const pairs = $derived(splitLines(lines));
</script>

<div class="diff" class:split>
  {#if split}
    {#each pairs as item, index (index)}
      {#if item.kind === "full"}
        <div class="row full">
          <span class="line {item.line.kind}"><span class="text">{item.line.text}</span></span>
        </div>
      {:else}
        <div class="row pair">
          <span class="cell {item.left?.kind ?? 'empty'}"><span class="gutter">{item.left?.oldLine ?? ""}</span><span class="text">{item.left?.text ?? ""}</span></span>
          <span class="cell {item.right?.kind ?? 'empty'}"><span class="gutter">{item.right?.newLine ?? ""}</span><span class="text">{item.right?.text ?? ""}</span></span>
        </div>
        {#if afterLine !== undefined && item.right !== null}
          <div class="after">
            {@render afterLine(item.right)}
          </div>
        {/if}
      {/if}
    {/each}
  {:else}
    {#each unified as item, index (index)}
      {#if item.kind === "fold"}
        <div class="row"><span class="line fold"><span class="text">{item.count}</span></span></div>
      {:else}
        <div class="row">
          <span class="line {item.line.kind}">
            <span class="gutter">{item.line.oldLine ?? ""}</span>
            <span class="gutter">{item.line.newLine ?? ""}</span>
            <span class="text">{item.line.text}</span>
          </span>
        </div>
        {#if afterLine !== undefined}
          <div class="after">
            {@render afterLine(item.line)}
          </div>
        {/if}
      {/if}
    {/each}
  {/if}
</div>

<style>
  .diff {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    font-family: var(--mono);
    font-size: 12px;
    line-height: 20px;
    color: var(--diff-tx);
  }

  .after {
    font-family: var(--font);
    font-size: 12.5px;
    color: var(--tx);
    white-space: normal;
  }

  .line,
  .cell {
    display: flex;
    white-space: pre;
  }

  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .cell {
    min-width: 0;
    overflow: hidden;
  }

  .gutter {
    flex: 0 0 44px;
    padding-right: 10px;
    text-align: right;
    color: var(--diff-gutter);
    user-select: none;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    padding-right: 8px;
  }

  .added {
    color: var(--ok);
    background: var(--ok-tint);
  }

  .removed {
    background: var(--removed-tint);
  }

  .removed .gutter {
    background: var(--removed-gutter-tint);
  }

  .empty {
    background: var(--hover);
  }

  .hunk,
  .fold {
    color: var(--mu);
  }

  .meta {
    color: var(--di);
  }

  .context {
    color: var(--diff-tx);
  }
</style>
