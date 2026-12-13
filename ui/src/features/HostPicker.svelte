<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";
import { type HostRow, isHostMissing, localHostName } from "../model/hosts";

interface Props {
  value?: string;
  hosts: HostRow[];
}

let { value = $bindable(""), hosts }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

const missing = $derived(isHostMissing(value, hosts));
const triggerLabel = $derived(value === "" ? t("newSession.hostLocal") : value);
</script>

<Picker
  label={t("newSession.host")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  chevron={false}
  align="start"
>
  {#snippet content()}
    <Text tone={missing ? "err" : "fg"} size="sm" truncate>{triggerLabel}</Text>
    {#if missing}
      <Text tone="err" size="xs">{t("newSession.hostUnavailable")}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={t("newSession.host")} tabbable>
      <ListboxOption
        id={`${listId}-local`}
        selected={value === ""}
        active={false}
        roomy
        onchoose={() => {
          value = "";
          close(true);
        }}
      >
        <Stack direction="column">
          <Text tone="fg" size="md" truncate>{t("newSession.hostLocal")}</Text>
          <Text size="caption" tone="di" truncate>{localHostName}</Text>
        </Stack>
      </ListboxOption>
      {#each hosts as host (host.name)}
        <ListboxOption
          id={`${listId}-${host.name}`}
          selected={host.name === value}
          active={false}
          roomy
          onchoose={() => {
            value = host.name;
            close(true);
          }}
        >
          <Stack direction="column">
            <Text tone="fg" size="md" truncate>{host.name}</Text>
            {#if host.workspace !== ""}
              <Text size="caption" tone="di" mono truncate>{host.workspace}</Text>
            {/if}
          </Stack>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
