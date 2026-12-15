<script lang="ts">
import { Stack, Text } from "../lib/ui";

interface Props {
  title: string;
  description: string;
  descriptionWidth: string;
}

let { title, description, descriptionWidth }: Props = $props();
</script>

<Stack gap={1}>
  <Text as="h1" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{title}</Text>
  <Text size="md" tone="mu" maxWidthCss={descriptionWidth}>{description}</Text>
</Stack>
