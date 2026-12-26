<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  added: number;
  removed: number;
}

let { added, removed }: Props = $props();
</script>

<Stack direction="row" justify="end" basisCss="var(--size-34)">
  <Text size="xs" tone="sage" numeric>{added > 0 ? `+${added}` : ""}</Text>
</Stack>
<Stack direction="row" justify="end" basisCss="var(--size-26)">
  <Text size="xs" tone="ci-failed" numeric>{removed > 0 ? `−${removed}` : ""}</Text>
</Stack>
