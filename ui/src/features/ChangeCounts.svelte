<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  added: number;
  removed: number;
}

let { added, removed }: Props = $props();
</script>

<Stack direction="row" gap={2} align="center">
  <Stack direction="row" justify="end" minWidthCss="34px">
    <Text size="xs" tone="sage" numeric>{added > 0 ? `+${added}` : ""}</Text>
  </Stack>
  <Stack direction="row" justify="end" minWidthCss="26px">
    <Text size="xs" tone="ci-failed" numeric>{removed > 0 ? `−${removed}` : ""}</Text>
  </Stack>
</Stack>
