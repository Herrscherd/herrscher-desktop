<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  label: string;
  children: Snippet;
}

let { label, children }: Props = $props();
</script>

<Stack direction="column" gap={1}>
  <Text size="sm" tone="mu">{label}</Text>
  {@render children()}
</Stack>
