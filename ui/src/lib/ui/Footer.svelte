<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Fidable } from "./fid";
import type { Gap } from "./tone";

interface Props extends Fidable {
  children: Snippet;
  height?: number;
  paddingX?: Gap;
  gap?: Gap;
}

let { fid = undefined, children, height = 48, paddingX = 2, gap = 0 }: Props = $props();
</script>

<div class="footer" data-fid={fid} style:height={`${height}px`} style:padding={`0 ${densitySpace(paddingX)}`} style:gap={densitySpace(gap)}>{@render children()}</div>

<style>
  .footer {
    border-top: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    align-items: center;
    flex: none;
    min-width: 0;
  }
</style>
