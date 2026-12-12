<script lang="ts">
import { Bubble, Text } from "../lib/ui";
import { textParts } from "../model/mentions";

interface Props {
  text: string;
}

let { text }: Props = $props();
const parts = $derived(textParts(text));
</script>

<Bubble>
  <Text wrap="pre" tone="tx">{#each parts as part, index (index)}{#if part.mention}<Text tone="info" weight={500}>{part.text}</Text>{:else}{part.text}{/if}{/each}</Text>
</Bubble>
