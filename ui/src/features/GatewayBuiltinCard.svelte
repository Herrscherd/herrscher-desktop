<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Chip, Icon, LogoTile, PhoneGlyph, SquareTerminal, Stack, Switch, Text } from "../lib/ui";
import { failureLead } from "../model/failure";
import { terminalCommand } from "../model/follow";
import type { DeviceAccess } from "../model/gatewayBoard";
import type { Reading } from "../model/listing";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  access: DeviceAccess | null;
  phones: Reading<number>;
  frozen: boolean;
  refusal: string | null;
  onaccess: (enabled: boolean) => void;
}

let { access, phones, frozen, refusal, onaccess }: Props = $props();

const { t } = useLocale();
const address = $derived([access?.network ?? "", access?.address ?? ""].filter((part) => part !== "").join(", "));
const enabled = $derived(access?.enabled ?? (phones.ok && phones.value > 0));
</script>

{#snippet command(words: string)}
  <Text size="xs" mono tone="title">{terminalCommand} {words}</Text>
{/snippet}

<Card bare clip fid="gateway-builtin">
  <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-10) var(--space-14)">
    <LogoTile size={28}><Icon glyph={SquareTerminal} size={15} tone="tx" /></LogoTile>
    <Stack direction="column" grow basisCss="0" minWidthCss="0">
      <Stack direction="row" align="center" gapCss="var(--space-8)">
        <Text weight={500} tone="fg">{t("gateways.terminal")}</Text>
        <Chip>{t("gateways.terminal.builtin")}</Chip>
      </Stack>
      <Stack marginCss="var(--space-1) 0 0">
        <Text as="div" fontSize="var(--fs-11-5)" tone="di">{@render command("attach <id>")} {t("gateways.terminal.or")} {@render command("tui")}</Text>
      </Stack>
    </Stack>
  </Stack>
  <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-10) var(--space-14)" divided>
    <LogoTile size={28}><Icon glyph={PhoneGlyph} size={15} tone="tx" /></LogoTile>
    <Stack direction="column" grow basisCss="0" minWidthCss="0">
      <Stack direction="row" align="center" gapCss="var(--space-8)">
        <Text weight={500} tone="fg">{t("gateways.web")}</Text>
        {#if phones.ok}
          <Chip tone={phones.value > 0 ? "ok" : "neutral"}>{t(phones.value === 1 ? "gateways.web.one" : "gateways.web.other", { count: phones.value })}</Chip>
        {/if}
      </Stack>
      {#if !phones.ok}
        <Text size="xs" tone="err" wrap="anywhere">{failureLead(phones.failure, t)}</Text>
      {/if}
      {#if address !== ""}
        <Stack marginCss="var(--space-1) 0 0">
          <Text as="div" fontSize="var(--fs-11-5)" tone="di" wrap="anywhere">{address}</Text>
        </Stack>
      {/if}
    </Stack>
    <Switch label={t("gateways.web")} disabled={frozen} bind:checked={() => enabled, onaccess} />
  </Stack>
  <SettingsRefusal {refusal} />
</Card>
