<script lang="ts">
import { Text } from "../lib/ui";

interface Props {
  title: string;
  description: string;
}

let { title, description }: Props = $props();
</script>

<div class="head">
  <Text as="h1" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{title}</Text>
  <div class="description">
    <Text size="md" tone="mu">{description}</Text>
  </div>
</div>

<style>
  .head {
    margin-bottom: 4px;
  }

  .description {
    margin-top: 4px;
    max-width: 560px;
  }
</style>
