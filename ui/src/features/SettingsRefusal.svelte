<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  refusal: string | null;
}

let { refusal }: Props = $props();
</script>

{#if refusal !== null}
  <Stack direction="row" paddingCss="var(--space-8) var(--space-14) var(--space-10)">
    <Text as="p" role="alert" size="xs" tone="err" wrap="anywhere">{refusal}</Text>
  </Stack>
{/if}
