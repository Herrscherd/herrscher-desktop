<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Icon, Listbox, ListboxOption, Picker, Stack, Text } from "../lib/ui";
import { Share2 } from "../lib/ui/icons";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { checkReady, stateLook } from "../model/health";

interface Props {
  value?: string[];
  gateways: GatewayCheck[];
}

let { value = $bindable([]), gateways }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

const valueLabel = $derived(
  value.length === 0
    ? t("newSession.gatewayDefault")
    : joinedClauses(
        [t("newSession.followApp"), ...value.map((name) => gatewayTitle(gateways, name, name))],
        t,
      ),
);
const triggerLabel = $derived(t("value.labelled", { label: t("newSession.followOn"), value: valueLabel }));

function toggle(kind: string) {
  value = value.includes(kind) ? value.filter((chosen) => chosen !== kind) : [...value, kind];
}
</script>

<Picker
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
    <Icon glyph={Share2} size={13} />
    <Text tone="di" size="sm">{t("newSession.followOn")}</Text>
    <Text tone="title" size="sm" truncate>{valueLabel}</Text>
  {/snippet}
  {#snippet panel()}
    <Listbox id={listId} label={t("newSession.followOn")} tabbable>
      {#if gateways.length === 0}
        <Text tone="mu" size="sm">{t("newSession.gatewayNone")}</Text>
      {/if}
      {#each gateways as gateway, index (gateway.name)}
        {@const ready = checkReady(gateway.state)}
        <ListboxOption
          id={`${listId}-option-${index}`}
          {index}
          selected={value.includes(gateway.name)}
          roomy
          disabled={!ready && !value.includes(gateway.name)}
          onchoose={() => toggle(gateway.name)}
        >
          <Stack direction="column">
            <Text tone="fg" size="md" truncate>{gatewayTitle(gateways, gateway.name, gateway.name)}</Text>
            {#if !ready}
              <Text tone="mu" size="xs">{t(stateLook(gateway.state).key)}</Text>
            {/if}
          </Stack>
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
