<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  description?: string | undefined;
  actions?: Snippet | undefined;
  introFid?: string | undefined;
  children: Snippet;
}

let { title, description = undefined, actions = undefined, introFid = undefined, children }: Props = $props();
</script>

<Stack direction="column" gapCss="var(--space-20)">
  <Stack direction="row" align="start" gapCss="var(--space-16)" wrap fid="header">
    <Stack direction="column" grow basisCss="var(--size-320)" gapCss="var(--space-4)">
      <Text as="h1" size="lg" weight={600} tone="fg" leading="body" tracking="tight" fid="page-title">{title}</Text>
      {#if description !== undefined}
        <Text as="p" size="md" tone="mu" maxWidthCss="var(--size-560)" fid={introFid}>{description}</Text>
      {/if}
    </Stack>
    {#if actions}
      <Stack direction="row" align="center" gapCss="var(--space-8)" minWidthCss="max-content" fid="page-actions">{@render actions()}</Stack>
    {/if}
  </Stack>
  {@render children()}
</Stack>
