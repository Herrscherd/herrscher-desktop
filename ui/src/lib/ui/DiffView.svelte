<script lang="ts">
import type { Snippet } from "svelte";
import { type DiffSide, lineColours } from "../../model/diffColours";
import { type FoldItem, foldUnchanged, type PatchLine, type SplitItem, splitLines } from "../../model/review";
import Sliced from "./Sliced.svelte";

interface LinePick {
  label: (line: number) => string;
  onpick: (line: number) => void;
}

interface Props {
  lines: PatchLine[];
  path?: string;
  variant?: "plain" | "excerpt" | "review";
  folded?: boolean;
  split?: boolean;
  afterLine?: Snippet<[PatchLine]>;
  linePick?: LinePick | undefined;
}

let { lines, path = "", variant = "plain", folded = false, split = false, afterLine, linePick }: Props = $props();

const signs: Partial<Record<PatchLine["kind"], string>> = { added: "+", removed: "−" };

function signOf(line: PatchLine): string {
  return signs[line.kind] ?? "";
}

const colours = $derived(lineColours(lines, path));
const unified = $derived<FoldItem[]>(folded ? foldUnchanged(lines) : lines.map((line) => ({ kind: "line", line })));
const pairs = $derived(splitLines(lines));
</script>

{#snippet code(line: PatchLine, side: DiffSide)}
  {#each colours(line, side) as run, index (index)}{#if run.kind === "plain"}{run.text}{:else}<span class={run.kind}>{run.text}</span>{/if}{/each}
{/snippet}

{#snippet newGutter(number: number | null)}
  {#if number === null || linePick === undefined}
    <span class="gutter">{number ?? ""}</span>
  {:else}
    <button type="button" class="gutter pick" tabindex="-1" aria-label={linePick.label(number)} title={linePick.label(number)} onclick={() => linePick.onpick(number)}>{number}</button>
  {/if}
{/snippet}

{#snippet half(line: PatchLine | null, side: DiffSide, number: number | null)}
  <span class="cell {line?.kind ?? 'empty'}">
    {#if side === "new"}{@render newGutter(number)}{:else}<span class="gutter">{number ?? ""}</span>{/if}
    <span class="sign">{line === null ? "" : signOf(line)}</span>
    <span class="text">{#if line !== null}{@render code(line, side)}{/if}</span>
  </span>
{/snippet}

{#snippet splitRow(item: SplitItem)}
  {#if item.kind === "full"}
    <div class="row full">
      <span class="line {item.line.kind}"><span class="text">{item.line.text}</span></span>
    </div>
  {:else}
    <div class="row pair">
      {@render half(item.left, "old", item.left?.oldLine ?? null)}
      {@render half(item.right, "new", item.right?.newLine ?? null)}
    </div>
    {#if afterLine !== undefined && item.right !== null}
      <div class="after">
        {@render afterLine(item.right)}
      </div>
    {/if}
  {/if}
{/snippet}

{#snippet unifiedRow(item: FoldItem)}
  {#if item.kind === "fold"}
    <div class="row"><span class="line fold"><span class="text">{item.count}</span></span></div>
  {:else}
    <div class="row">
      <span class="line {item.line.kind}">
        <span class="gutter">{item.line.oldLine ?? ""}</span>
        {@render newGutter(item.line.newLine)}
        <span class="sign">{signOf(item.line)}</span>
        <span class="text">{@render code(item.line, item.line.kind === "removed" ? "old" : "new")}</span>
      </span>
    </div>
    {#if afterLine !== undefined}
      <div class="after">
        {@render afterLine(item.line)}
      </div>
    {/if}
  {/if}
{/snippet}

{#if variant === "review"}
  <div class="diff review" class:split>
    {#key path}
      {#if split}
        <Sliced items={pairs} row={splitRow} />
      {:else}
        <Sliced items={unified} row={unifiedRow} />
      {/if}
    {/key}
  </div>
{:else}
  <div class="diff" class:excerpt={variant === "excerpt"}>
    {#each lines as line, index (index)}
      <span
        class="line"
        class:added={line.kind === "added"}
        class:removed={line.kind === "removed"}
        class:hunk={line.kind === "hunk"}
        class:meta={line.kind === "meta"}
        class:context={line.kind === "context"}
      >{line.text}</span>
    {/each}
  </div>
{/if}

<style>
  .diff {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    line-height: 1.5;
    color: var(--tx);
  }

  .line {
    display: block;
    white-space: pre;
    padding: 0 var(--space-8);
  }

  .added {
    color: var(--ok);
    background: var(--ok-tint);
  }

  .removed {
    color: var(--err);
    background: var(--err-tint);
  }

  .hunk {
    color: var(--mu);
  }

  .meta {
    color: var(--di);
  }

  .context {
    color: var(--tx);
  }

  .diff.excerpt {
    flex: none;
    padding: var(--space-8) 0;
    line-height: 1.7;
    background: var(--foot);
  }

  .excerpt .line {
    padding: 0 var(--space-14);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .excerpt .added {
    color: var(--ok-soft);
    background: var(--diff-add-tint);
  }

  .excerpt .removed {
    color: var(--err-soft);
    background: var(--removed-tint);
  }

  .excerpt .hunk {
    color: var(--di);
  }

  .excerpt .context {
    color: var(--title);
  }

  .diff.review {
    font-size: var(--fs-12);
    line-height: var(--lh-20);
    color: var(--diff-tx);
    tab-size: 4;
    font-variant-ligatures: none;
  }

  .review .line,
  .review .cell {
    display: flex;
    padding: 0;
    white-space: pre;
  }

  .review .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }

  .review .cell {
    min-width: 0;
    overflow: hidden;
  }

  .review .gutter {
    flex: 0 0 44px;
    padding-right: var(--space-10);
    text-align: right;
    color: var(--diff-gutter);
    user-select: none;
  }

  .review .pick {
    border: 0;
    padding-block: 0;
    padding-left: 0;
    background: none;
    font: inherit;
    cursor: pointer;
  }

  .review .pick:hover,
  .review .pick:focus-visible {
    color: var(--fg);
  }

  .review .sign {
    flex: 0 0 16px;
    text-align: center;
    user-select: none;
  }

  .review .text {
    flex: 1 1 0;
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .review .added,
  .review .removed {
    color: var(--diff-tx);
  }

  .review .added {
    background: var(--diff-add-tint);
  }

  .review .added .gutter {
    background: var(--diff-add-gutter);
  }

  .review .added .sign {
    color: var(--diff-add-sign);
  }

  .review .removed {
    background: var(--removed-tint);
  }

  .review .removed .gutter {
    background: var(--removed-gutter-tint);
  }

  .review .removed .sign {
    color: var(--diff-del-sign);
  }

  .review .empty {
    background: var(--hover);
  }

  .review .hunk {
    background: var(--diff-hunk-tint);
    color: var(--diff-hunk-tx);
  }

  .review .fold {
    color: var(--mu);
  }

  .review .meta {
    color: var(--di);
  }

  .review .context {
    color: var(--diff-tx);
  }

  .review .keyword {
    color: var(--code-keyword);
  }

  .review .string {
    color: var(--code-string);
  }

  .review .comment {
    color: var(--mu);
  }

  .review .after {
    font-family: var(--font);
    font-size: var(--fs-12-5);
    line-height: 1.45;
    color: var(--tx);
    white-space: normal;
  }
</style>
