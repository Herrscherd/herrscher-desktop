<script lang="ts">
import type { Snippet } from "svelte";
import { densitySpace } from "./density";
import type { Fidable } from "./fid";
import type { Gap } from "./tone";

interface Props extends Fidable {
  children: Snippet;
  minHeight?: string;
  paddingX?: Gap;
  paddingY?: Gap;
}

let { fid = undefined, children, minHeight = "var(--size-48)", paddingX = 2, paddingY = 0 }: Props = $props();
</script>

<div class="footer" data-fid={fid} style:min-height={minHeight} style:padding={`${densitySpace(paddingY)} ${densitySpace(paddingX)}`} style:gap={densitySpace(2)}>{@render children()}</div>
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
