<script lang="ts">
import { useLocale } from "../i18n/context";
import { Listbox, ListboxOption, Stack, Text } from "../lib/ui";
import { type HostRow, localHostName, remoteHostsOf } from "../model/hosts";

interface Props {
  value: string;
  hosts: HostRow[];
  onchoose: (host: string) => void;
}

let { value, hosts, onchoose }: Props = $props();

const { t } = useLocale();
const uid = $props.id();

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}
</script>

<Listbox id={`${uid}-list`} label={t("newSession.host")} tabbable>
  <ListboxOption
    id={optionId(0)}
    index={0}
    selected={value === ""}
    roomy
    onchoose={() => onchoose("")}
  >
    <Stack direction="column">
      <Text tone="fg" size="md" truncate>{t("newSession.hostLocal")}</Text>
      <Text size="caption" tone="di" truncate>{localHostName}</Text>
    </Stack>
  </ListboxOption>
  {#each remoteHostsOf(hosts) as host, position (host.name)}
    <ListboxOption
      id={optionId(position + 1)}
      index={position + 1}
      selected={host.name === value}
      roomy
      onchoose={() => onchoose(host.name)}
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
