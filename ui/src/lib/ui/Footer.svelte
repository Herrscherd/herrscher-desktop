<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Gap } from "./tone";

interface Props {
  children: Snippet;
  height?: number;
  paddingX?: Gap;
}

let { children, height = 48, paddingX = 2 }: Props = $props();
</script>

<div class="footer" style:min-height={`${height}px`} style:padding={`0 ${densitySpace(paddingX)}`}>{@render children()}</div>

<style>
  .footer {
    border-top: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    align-items: center;
    flex: none;
    flex-wrap: wrap;
    row-gap: calc(8px * var(--density-scale, 1));
    min-width: 0;
  }
</style>
