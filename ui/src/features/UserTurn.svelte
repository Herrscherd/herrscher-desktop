<script lang="ts">
import { Bubble, Text } from "../lib/ui";

interface Props {
  text: string;
}

let { text }: Props = $props();
</script>

<Bubble>
  <Text wrap="pre" tone="tx">{text}</Text>
</Bubble>
