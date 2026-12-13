<script lang="ts">
import { Card, Stack, Text } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const widgets = $derived(registry.widgets);
</script>

{#each widgets as widget (widget.key)}
  <Card>
    <Stack gap={2}>
      <Text size="sm" tone="fg">{widget.title}</Text>
      <BlockScreen kind="widget" root={widget.root} params={{}} {registry} />
    </Stack>
  </Card>
{/each}
