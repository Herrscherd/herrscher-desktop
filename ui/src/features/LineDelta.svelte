<script lang="ts">
import { Text } from "../lib/ui";

interface Props {
  added?: number | undefined;
  removed?: number | undefined;
}

let { added, removed }: Props = $props();
</script>

{#if added}<Text size="xs" tone="sage" numeric>+{added}</Text>{/if}
{#if removed}<Text size="xs" tone="ci-failed" numeric>−{removed}</Text>{/if}
