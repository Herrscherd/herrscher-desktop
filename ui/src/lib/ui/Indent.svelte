<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  depth: number;
  children: Snippet;
}

let { depth, children }: Props = $props();
</script>

<div class="indent" style:padding-inline-start={`${Math.max(0, depth - 1) * 16}px`}>
  {@render children()}
</div>
