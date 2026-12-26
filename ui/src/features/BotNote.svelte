<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  message: string | null;
}

let { message }: Props = $props();
</script>

{#if message !== null}
  <Stack paddingCss="var(--space-8) 0" divided>
    <Text as="p" size="sm" tone="warn" wrap="anywhere" role="status">{message}</Text>
  </Stack>
{/if}
