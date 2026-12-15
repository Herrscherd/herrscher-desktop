<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import { densitySpace } from "./density";
import type { Gap } from "./tone";

interface Props extends Fidable {
  children: Snippet;
  height?: number;
  paddingX?: Gap;
}

let { fid = undefined, children, height = 48, paddingX = 2 }: Props = $props();
</script>

<div class="footer" data-fid={fid} style:height={`${height}px`} style:padding={`0 ${densitySpace(paddingX)}`}>{@render children()}</div>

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
