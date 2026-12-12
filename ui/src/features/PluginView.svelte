<script lang="ts">
import { Pane, ScrollArea, Stack, Text } from "../lib/ui";
import type { BlockNode } from "../model/blockTree";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";

interface Props {
  title: string;
  root: BlockNode | null;
  params: Record<string, string>;
  registry: Registry;
}

let { title, root, params, registry }: Props = $props();
</script>

<Pane label={title}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{title}</Text>
  {/snippet}
  <ScrollArea label={title}>
    <Stack direction="column" padding={4}>
      <BlockScreen {root} {params} {registry} />
    </Stack>
  </ScrollArea>
</Pane>
