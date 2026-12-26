<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  count?: string | undefined;
  spaced?: boolean;
}

let { title, count = undefined, spaced = false }: Props = $props();
</script>

<Stack direction="row" gapCss="var(--space-5)" align="center" paddingCss={spaced ? "var(--space-12) var(--space-14) var(--space-3)" : "var(--space-8) var(--space-14) var(--space-3)"}>
  <Stack grow>
    <Text size="xs" weight={500} tone="di" lineHeight="1.45">{title}</Text>
  </Stack>
  {#if count !== undefined}
    <Text size="xs" tone="di" numeric lineHeight="1.45">{count}</Text>
  {/if}
</Stack>
