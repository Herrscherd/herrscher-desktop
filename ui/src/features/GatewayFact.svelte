<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<Stack direction="row" align="center" minHeight="var(--size-36)" paddingCss="var(--space-4) var(--space-14)" gapCss="var(--space-4) 0" wrap divided>
  <Text size="md" tone="di" width="var(--size-180)">{label}</Text>
  <Stack direction="row" align="center" gapCss="var(--space-8)" grow basisCss="var(--size-180)" minWidthCss="0" wrap>{@render children()}</Stack>
</Stack>
