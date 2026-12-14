<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, StatusBar } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t } = useLocale();
const items = $derived(registry.statusItems);
</script>

{#if items.length > 0}
  <StatusBar label={t("status.label")}>
    {#each items as item (item.key)}
      <BlockScreen kind="status" root={item.root} params={{}} {registry} />
      {#if item.route !== null}
        {@const route = item.route}
        <Button variant="ghost" size="sm" onclick={() => registry.open(route)}>
          {t("status.open")}
        </Button>
      {/if}
    {/each}
  </StatusBar>
{/if}
