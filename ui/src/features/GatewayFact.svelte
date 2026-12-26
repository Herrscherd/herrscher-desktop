<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<Stack direction="row" align="center" minHeight="var(--size-36)" paddingCss="0 var(--space-14)" divided>
  <Text size="md" tone="di" width="var(--size-180)">{label}</Text>
  <Stack direction="row" align="center" gapCss="var(--space-8)" grow basisCss="0" minWidthCss="0" wrap>{@render children()}</Stack>
</Stack>
