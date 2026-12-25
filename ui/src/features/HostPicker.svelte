<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";
import { type IconGlyph, Server } from "../lib/ui/icons";
import { type HostRow, isHostMissing, localHostName, remoteHostsOf } from "../model/hosts";

interface Props {
  value?: string;
  hosts: HostRow[];
  glyph?: IconGlyph;
  localName?: string | undefined;
}

let { value = $bindable(""), hosts, glyph = Server, localName = undefined }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

const missing = $derived(isHostMissing(value, hosts));
const triggerLabel = $derived(value === "" ? (localName ?? t("newSession.hostLocal")) : value);
</script>

<Picker
  variant="ghost"
  label={t("newSession.host")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  chevron={false}
  triggerGap={4}
  align="start"
>
  {#snippet content()}
    <Icon {glyph} size={13} />
    <Text tone={missing ? "err" : "mu"} size="sm" truncate>{triggerLabel}</Text>
    {#if missing}
      <Text tone="err" size="xs">{t("newSession.hostUnavailable")}</Text>
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={t("newSession.host")} tabbable>
      <ListboxOption
        id={optionId(0)}
        index={0}
        selected={value === ""}
        roomy
        onchoose={() => {
          value = "";
          close();
        }}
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
          onchoose={() => {
            value = host.name;
            close();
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
