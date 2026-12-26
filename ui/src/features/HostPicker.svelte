<script lang="ts">
import { useLocale } from "../i18n/context";
import { Icon, Picker, Separator, Server, Stack, Text } from "../lib/ui";
import { type HostRow, isHostMissing } from "../model/hosts";
import HostOptions from "./HostOptions.svelte";

interface Props {
  value?: string;
  hosts: HostRow[];
}

let { value = $bindable(""), hosts }: Props = $props();

const { t } = useLocale();
let open = $state(false);

const missing = $derived(isHostMissing(value, hosts));
const triggerLabel = $derived(value === "" ? t("newSession.hostLocal") : value);
const consequence = $derived(value === "" || missing ? "" : t("newSession.hostRuns", { host: value }));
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
    <Icon glyph={Server} size={13} />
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
        if (host === "") {
          close();
        }
      }}
    />
    {#if consequence !== ""}
      <Stack paddingCss="var(--space-4) 0">
        <Separator />
      </Stack>
      <Text as="p" role="status" size="xs" tone="mu" paddingCss="var(--space-6) var(--space-8) var(--space-8)">{consequence}</Text>
    {/if}
  {/snippet}
</Picker>
