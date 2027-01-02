<script lang="ts">
import type { Fidable } from "./fid";

export interface JournalLine {
  text: string;
  tone: "command" | "plain" | "ok";
}

interface Props extends Fidable {
  label: string;
  lines: readonly JournalLine[];
}

let { label, lines, fid = undefined }: Props = $props();

let box = $state<HTMLElement>();

$effect(() => {
  if (box !== undefined && lines.length > 0) {
    box.scrollTop = box.scrollHeight;
  }
});
</script>

<div bind:this={box} class="journal" role="log" aria-label={label} data-fid={fid}>
  {#each lines as line, index (index)}
    <div class="line" data-tone={line.tone}>{line.text}</div>
  {/each}
</div>

<style>
  .journal {
    max-height: var(--size-160);
    overflow-y: auto;
    padding: var(--space-8) var(--space-10);
    border-radius: var(--r-sm);
    background: var(--side);
    box-shadow: inset 0 0 0 1px var(--line);
    font-family: var(--mono);
    font-size: var(--fs-11);
    line-height: var(--lh-17-6);
    color: var(--mu);
  }

  .line {
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .line[data-tone="command"] {
    color: var(--title);
  }

  .line[data-tone="ok"] {
    color: var(--ok-soft);
  }
</style>
