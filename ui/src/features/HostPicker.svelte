<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Picker, Text } from "../lib/ui";
import { type IconGlyph, Server } from "../lib/ui/icons";
import { type HostRow, isHostMissing } from "../model/hosts";
import HostOptions from "./HostOptions.svelte";

interface Props {
  value?: string;
  hosts: HostRow[];
  glyph?: IconGlyph;
  localName?: string | undefined;
}

let { value = $bindable(""), hosts, glyph = Server, localName = undefined }: Props = $props();

const { t } = useLocale();
let open = $state(false);

const missing = $derived(isHostMissing(value, hosts));
const triggerLabel = $derived(value === "" ? (localName ?? t("newSession.hostLocal")) : value);
</script>

<Picker
  chevronSize={12}
  variant="ghost"
  label={t("newSession.host")}
  triggerLabel={triggerLabel}
  bind:open
  width={300}
  chevron={false}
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
    <HostOptions
      {value}
      {hosts}
      onchoose={(host) => {
        value = host;
        close();
      }}
    />
  {/snippet}
</Picker>
