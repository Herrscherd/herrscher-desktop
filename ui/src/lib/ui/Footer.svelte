<script lang="ts">
import type { Snippet } from "svelte";
import Reflow from "./Reflow.svelte";

interface Props {
  children: Snippet;
}

let { children }: Props = $props();
</script>

<Reflow
  gapCss="calc(8px * var(--density-scale, 1)) 0"
  paddingCss="0 8px"
  wrappedPaddingCss="calc(8px * var(--density-scale, 1)) 8px"
  minHeight={48}
  justify="start"
  divided
  background="var(--sb)"
>
  {@render children()}
</Reflow>
