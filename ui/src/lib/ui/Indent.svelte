<script lang="ts">
import type { Snippet } from "svelte";
import { indentPixels } from "../../model/indent";

interface Props {
  depth: number;
  children: Snippet;
}

let { depth, children }: Props = $props();
</script>

<div style:padding-inline-start={`${indentPixels(depth)}px`}>
  {@render children()}
</div>
