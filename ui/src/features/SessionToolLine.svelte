<script lang="ts">
import type { Snippet } from "svelte";
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  hint: string;
  fid: string;
  mark: Snippet;
  chip?: Snippet;
  control: Snippet;
}

let { title, hint, fid, mark, chip, control }: Props = $props();
</script>

<Stack direction="row" align="center" gapCss="var(--space-8)" minHeight="var(--size-40)" paddingCss="var(--space-4) var(--space-10)">
  {@render mark()}
  <Stack direction="column" grow>
    <Stack direction="row" align="center" gapCss="var(--space-8)">
      <Text size="md" tone="fg" leading="tight" truncate {title} {fid}>{title}</Text>
      {@render chip?.()}
    </Stack>
    {#if hint !== ""}
      <Text size="xs" tone="di" leading="tight" truncate title={hint}>{hint}</Text>
    {/if}
  </Stack>
  {@render control()}
</Stack>
