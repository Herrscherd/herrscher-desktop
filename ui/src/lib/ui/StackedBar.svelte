<script lang="ts">
import type { Fidable } from "./fid";

export type ShareTone = "share-1" | "share-2" | "share-3" | "share-4";

interface Segment {
  percent: number;
  tone: ShareTone;
}

interface Props extends Fidable {
  label: string;
  segments: Segment[];
  width?: number;
}

let { fid = undefined, label, segments, width = 140 }: Props = $props();
</script>

<span class="stacked" role="img" aria-label={label} data-fid={fid} style:width="{width}px">
  {#each segments as segment, index (index)}
    <span class="segment" data-tone={segment.tone} style:width="{segment.percent}%"></span>
  {/each}
</span>

<style>
  .stacked {
    display: flex;
    flex: none;
    height: 6px;
    border-radius: 3px;
    overflow: hidden;
  }

  .segment {
    display: block;
    height: 100%;
  }

  .segment[data-tone="share-1"] {
    background: var(--share-1);
  }

  .segment[data-tone="share-2"] {
    background: var(--share-2);
  }

  .segment[data-tone="share-3"] {
    background: var(--share-3);
  }

  .segment[data-tone="share-4"] {
    background: var(--share-4);
  }
</style>
