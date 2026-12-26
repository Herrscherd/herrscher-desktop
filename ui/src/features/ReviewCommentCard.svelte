<script lang="ts">
import type { Snippet } from "svelte";
import { Card, Stack } from "../lib/ui";
import type { Fidable } from "../lib/ui/fid";

interface Props extends Fidable {
  children: Snippet;
}

let { children, fid = undefined }: Props = $props();
</script>

<Card block surface="raised" paddingCss="var(--space-10) var(--space-12)" fontSize="var(--fs-13)" {fid}>
  <Stack gap={2}>
    {@render children()}
  </Stack>
</Card>
