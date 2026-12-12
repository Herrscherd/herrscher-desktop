<script lang="ts">
import { Bubble, Text } from "../lib/ui";

interface Props {
  text: string;
}

let { text }: Props = $props();
const segments = $derived(text.split(/(@\S+)/));
</script>

<Bubble>
  <Text wrap="pre" tone="tx">{#each segments as segment, index (index)}{#if index % 2 === 1}<Text tone="info" weight={500}>{segment}</Text>{:else}{segment}{/if}{/each}</Text>
</Bubble>
