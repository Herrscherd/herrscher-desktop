<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  description?: string | undefined;
  actions?: Snippet | undefined;
  introFid?: string | undefined;
  introWidthCss?: string;
  tight?: boolean;
  gapCss?: string;
  headGapCss?: string;
  children: Snippet;
}

let { title, description = undefined, actions = undefined, introFid = undefined, introWidthCss = "var(--size-560)", tight = false, gapCss = tight ? "var(--space-20)" : "var(--space-22)", headGapCss = gapCss, children }: Props = $props();
</script>

<Stack direction="column" gapCss={headGapCss}>
  <Stack direction="row" align="start" gapCss="var(--space-16)" wrap fid="header">
    <Stack direction="column" grow basisCss="var(--size-320)" gapCss="var(--space-4)">
      <Text as="h1" size="lg" weight={600} tone="fg" leading="body" tracking="tight" fid="page-title">{title}</Text>
      {#if description !== undefined}
        <Text as="p" size="md" tone="mu" maxWidthCss={introWidthCss} fid={introFid}>{description}</Text>
      {/if}
    </Stack>
    {#if actions}
      <Stack direction="row" align="center" gapCss={tight ? "var(--space-16)" : "var(--space-8)"} wrap>{@render actions()}</Stack>
    {/if}
  </Stack>
  <Stack direction="column" {gapCss}>
    {@render children()}
  </Stack>
</Stack>
