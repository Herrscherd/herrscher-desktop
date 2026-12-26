<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  mark?: Snippet | undefined;
  description?: string | undefined;
  hint?: string | undefined;
  actions?: Snippet | undefined;
  children: Snippet;
}

let { title, mark = undefined, description = undefined, hint = undefined, actions = undefined, children }: Props = $props();
</script>

<Stack direction="column" gapCss="var(--space-8)">
  <Stack direction="row" align="center" gapCss="var(--space-8)">
    {@render mark?.()}
    <Text as="h2" size="md" weight={500} tone="mu" leading="body">{title}</Text>
    {#if hint !== undefined}
      <Text size="xs" tone="di">{hint}</Text>
    {/if}
    {#if actions}
      <Stack direction="row" align="center" justify="end" gapCss="var(--space-8)" grow>{@render actions()}</Stack>
    {/if}
  </Stack>
  {#if description !== undefined}
    <Text size="sm" tone="di">{description}</Text>
  {/if}
  {@render children()}
</Stack>
