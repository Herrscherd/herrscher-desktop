<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";
import { Share2 } from "../lib/ui/icons";

interface Props {
  value?: string[];
  gateways: string[];
}

let { value = $bindable([]), gateways }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

const valueLabel = $derived(value.length === 0 ? t("newSession.gatewayDefault") : value.join(", "));
const triggerLabel = $derived(`${t("newSession.followOn")}: ${valueLabel}`);

function toggle(kind: string) {
  value = value.includes(kind) ? value.filter((chosen) => chosen !== kind) : [...value, kind];
}
</script>

<Picker
  chevronSize={12}
  variant="ghost"
  label={t("newSession.followOn")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  chevron={false}
  triggerGap={5}
  align="start"
>
  {#snippet content()}
    <Icon glyph={Share2} size={13} tight="start" />
    <Text tone="di" size="sm">{t("newSession.followOn")}</Text>
    <Text tone="title" size="sm" truncate>{valueLabel}</Text>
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
