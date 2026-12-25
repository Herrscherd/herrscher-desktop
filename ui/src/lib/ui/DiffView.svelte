<script lang="ts">
import type { Snippet } from "svelte";
import { foldUnchanged, type PatchLine, splitLines } from "../../model/review";
import { codeRuns, grammarOf } from "../../model/syntax";

interface Props {
  lines: PatchLine[];
  path?: string;
  variant?: "plain" | "review";
  folded?: boolean;
  split?: boolean;
  afterLine?: Snippet<[PatchLine]>;
}

let { lines, path = "", variant = "plain", folded = false, split = false, afterLine }: Props = $props();

const signs: Partial<Record<PatchLine["kind"], string>> = { added: "+", removed: "−" };
const bodyKinds: PatchLine["kind"][] = ["added", "removed", "context"];

function signOf(line: PatchLine): string {
  return signs[line.kind] ?? "";
}

function codeOf(line: PatchLine): string {
  return bodyKinds.includes(line.kind) ? line.text.slice(1) : line.text;
}

const grammar = $derived(grammarOf(path));
const unified = $derived(folded ? foldUnchanged(lines) : lines.map((line) => ({ kind: "line" as const, line })));
const pairs = $derived(splitLines(lines));
</script>

{#snippet code(line: PatchLine)}
  {#if bodyKinds.includes(line.kind)}
    {#each codeRuns(codeOf(line), grammar) as run, index (index)}{#if run.kind === "plain"}{run.text}{:else}<span class={run.kind}>{run.text}</span>{/if}{/each}
  {:else}
    {line.text}
  {/if}
{/snippet}

{#snippet half(line: PatchLine | null, number: number | null)}
  <span class="cell {line?.kind ?? 'empty'}">
    <span class="gutter">{number ?? ""}</span>
    <span class="sign">{line === null ? "" : signOf(line)}</span>
    <span class="text">{#if line !== null}{@render code(line)}{/if}</span>
  </span>
{/snippet}

{#if variant === "review"}
  <div class="diff review" class:split>
    {#if split}
      {#each pairs as item, index (index)}
        {#if item.kind === "full"}
          <div class="row full">
            <span class="line {item.line.kind}"><span class="text">{item.line.text}</span></span>
          </div>
        {:else}
          <div class="row pair">
            {@render half(item.left, item.left?.oldLine ?? null)}
            {@render half(item.right, item.right?.newLine ?? null)}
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
              <span class="sign">{signOf(item.line)}</span>
              <span class="text">{@render code(item.line)}</span>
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
{:else}
  <div class="diff">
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

  .review .sign {
    flex: 0 0 16px;
    text-align: center;
    user-select: none;
  }

  .review .text {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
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
