<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";

interface Props {
  value?: string[];
  gateways: string[];
}

let { value = $bindable([]), gateways }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

const triggerLabel = $derived(
  value.length === 0
    ? `${t("newSession.followOn")}: ${t("newSession.gatewayDefault")}`
    : `${t("newSession.followOn")}: ${value.join(", ")}`,
);

function toggle(kind: string) {
  value = value.includes(kind) ? value.filter((chosen) => chosen !== kind) : [...value, kind];
}
</script>

<Picker
  label={t("newSession.followOn")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  triggerWidth={195}
  chevron={false}
  align="start"
>
  {#snippet content()}
    <Text tone="fg" size="sm" truncate>{triggerLabel}</Text>
  {/snippet}
  {#snippet panel()}
    <Listbox id={listId} label={t("newSession.followOn")} tabbable>
      {#if gateways.length === 0}
        <Text tone="mu" size="sm">{t("newSession.gatewayNone")}</Text>
      {/if}
      {#each gateways as kind (kind)}
        <ListboxOption
          id={`${listId}-${kind}`}
          selected={value.includes(kind)}
          active={false}
          roomy
          onchoose={() => toggle(kind)}
        >
          <Stack direction="column">
            <Text tone="fg" size="md" truncate>{kind}</Text>
          </Stack>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
