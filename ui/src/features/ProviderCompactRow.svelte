<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, LogoTile, Stack, Switch, Text } from "../lib/ui";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { providerChip, providerSummary, providerTogglable } from "../model/providerView";
import BrandMark from "./BrandMark.svelte";
import ProviderSetupButton from "./ProviderSetupButton.svelte";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  card: ProviderCard;
  divided: boolean;
  frozen: boolean;
  onopen: (dialog: ProviderDialogState) => void;
  ontoggle: (enabled: boolean) => void;
}

let { card, divided, frozen, onopen, ontoggle }: Props = $props();

const { language, t } = useLocale();
const chip = $derived(providerChip(card));
const togglable = $derived(providerTogglable(card));
const summary = $derived(providerSummary(card, language, t));
</script>

<Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-9) var(--space-14)" {divided} fid={`provider-${card.name}`}>
  <LogoTile size={26}><BrandMark name={card.name} size="mini" /></LogoTile>
  <Stack direction="row" align="baseline" grow wrap gapCss="0 var(--space-6)">
    <Text size="md" weight={500} tone="fg">{identityLabel(card)}</Text>
    {#if summary !== ""}
      <Text size="md" tone="di">{summary}</Text>
    {/if}
  </Stack>
  {#if chip !== null}
    <Chip tone={chip.tone}>{t(chip.key)}</Chip>
  {/if}
  <ProviderSetupButton {card} {onopen} />
  {#if togglable}
    <Switch
      label={t("providers.toggle", { provider: identityLabel(card) })}
      disabled={frozen}
      bind:checked={() => card.enabled === true, ontoggle}
    />
  {/if}
</Stack>
