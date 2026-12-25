<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";

interface Props extends Fidable {
  label: string;
  stickToEnd?: boolean;
  topInset?: boolean;
  children: Snippet;
}

let { label, stickToEnd = false, topInset = false, fid = undefined, children }: Props = $props();

let viewport = $state<HTMLDivElement>();
let content = $state<HTMLDivElement>();
let pinned = true;

const nearEnd = 48;

function track() {
  if (viewport) {
    pinned = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < nearEnd;
  }
}

$effect(() => {
  if (!stickToEnd || !viewport || !content) {
    return;
  }
  const target = viewport;
  const observer = new ResizeObserver(() => {
    if (pinned) {
      target.scrollTop = target.scrollHeight;
    }
  });
  observer.observe(content);
  return () => observer.disconnect();
});
</script>

<div class="viewport" class:inset={topInset} data-fid={fid} bind:this={viewport} onscroll={track} role="log" aria-label={label} tabindex="-1">
  <div class="content" bind:this={content}>{@render children()}</div>
</div>

<style>
  .viewport {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    outline: none;
  }

  .inset {
    padding-top: var(--space-20);
  }

  .content {
    min-height: 100%;
    display: flex;
    flex-direction: column;
  }
</style>
