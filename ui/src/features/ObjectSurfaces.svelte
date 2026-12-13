<script lang="ts">
import { Stack, Text } from "../lib/ui";
import type { UIObject } from "../model/contributions";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";

interface Props {
  registry: Registry;
  object: UIObject;
  row: unknown;
}

let { registry, object, row }: Props = $props();

const panels = $derived(registry.panelsFor(object));
const menus = $derived(registry.menusFor(object));
</script>

{#each panels as panel (panel.key)}
  <Stack gap={2}>
    <Text size="sm" tone="fg">{panel.title}</Text>
    <BlockScreen kind={panel.key} root={panel.root} params={{}} {registry} object={row} />
  </Stack>
{/each}
{#each menus as menu, index (index)}
  <BlockScreen kind={object} root={menu} params={{}} {registry} object={row} />
{/each}
