<script lang="ts">
import { Button, RotateCw, Text } from "../lib/ui";

interface Props {
  label: string;
  readAt: string | null;
  disabled: boolean;
  onreload: () => void;
}

let { label, readAt, disabled, onreload }: Props = $props();
</script>

{#if readAt !== null}
  <Text size="xs" tone="di" numeric wrap="nowrap">{readAt}</Text>
{/if}
<Button variant="outline" size="sm" icon={RotateCw} iconSize={13} {disabled} onclick={onreload}>{label}</Button>
