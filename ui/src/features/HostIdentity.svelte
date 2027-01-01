<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Icon, LogoTile, Stack, Text } from "../lib/ui";
import { type HostRow, hostFacts, hostPresence } from "../model/hosts";
import { hostGlyph } from "./hostGlyph";

interface Props {
  host: HostRow;
  daemonOnline: boolean;
}

let { host, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const presence = $derived(hostPresence(host, daemonOnline));
const facts = $derived(hostFacts(host, language, t));
</script>

<Stack direction="row" gapCss="var(--space-12)" align="center">
  <LogoTile size={28}><Icon glyph={hostGlyph(host)} size={15} tone="tx" /></LogoTile>
  <Stack grow minWidthCss="0" gapCss="var(--space-2)">
    <Stack direction="row" gapCss="var(--space-8)" align="center" wrap>
      <Text tone="fg" weight={500}>{host.name}</Text>
      <Chip tone={presence.tone}>{t(presence.key)}</Chip>
      {#if host.local}
        <Chip>{t("hosts.local")}</Chip>
      {/if}
      {#if host.ephemeral}
        <Chip outline>{t("fleet.hosts.ephemeral")}</Chip>
      {/if}
      {#if host.transports.length > 0}
        <Chip>{host.transports.join(", ")}</Chip>
      {/if}
    </Stack>
    {#if facts !== ""}
      <Text size="xs" tone="di" mono truncate title={facts}>{facts}</Text>
    {/if}
  </Stack>
</Stack>
