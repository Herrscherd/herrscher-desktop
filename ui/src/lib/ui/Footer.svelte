<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Gap } from "./tone";

interface Props {
  children: Snippet;
  fid?: string;
  minHeight?: number;
  paddingX?: Gap;
}

let { fid = undefined, children, minHeight = 48, paddingX = 2 }: Props = $props();
</script>

<div class="footer" data-fid={fid} style:min-height={`${minHeight}px`} style:padding={`0 ${densitySpace(paddingX)}`} style:row-gap={densitySpace(2)}>{@render children()}</div>
<style>
  .footer {
    border-top: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    align-items: center;
    flex: none;
    flex-wrap: wrap;
    min-width: 0;
  }
</style>
