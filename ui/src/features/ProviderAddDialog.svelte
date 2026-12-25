<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, SettingRow, Text, TextField } from "../lib/ui";
import { identityLabel } from "../model/health";
import type { ProviderCard } from "../model/providers";
import { providerSetup } from "../model/providerView";
import { callOf, commandLine } from "../verbs/call";
import { pluginAdd } from "../verbs/catalog";
import ProviderCommandDialog from "./ProviderCommandDialog.svelte";
import ProviderSetupButton from "./ProviderSetupButton.svelte";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  cards: readonly ProviderCard[];
  onopen: (dialog: ProviderDialogState) => void;
  onredetect: () => void;
  onclose: () => void;
}

let { cards, onopen, onredetect, onclose }: Props = $props();

const { t } = useLocale();
let module = $state("");
const missing = $derived(cards.filter((card) => card.state === "off" && providerSetup(card) !== null));
const command = $derived(module.trim() === "" ? null : commandLine(callOf(pluginAdd, { module: module.trim() })));
</script>

<ProviderCommandDialog title={t("providers.add")} description={t("providers.add.description")} {command} {onredetect} {onclose}>
  {#if missing.length === 0}
    <Text as="p" size="sm" tone="di">{t("providers.add.connected")}</Text>
  {:else}
    <Card bare>
      {#each missing as card, index (card.name)}
        <SettingRow title={identityLabel(card)} divided={index > 0}>
          {#snippet control()}<ProviderSetupButton {card} {onopen} />{/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/if}
  <Text as="p" size="sm" tone="mu">{t("providers.add.plugin.description")}</Text>
  <TextField bind:value={module} label={t("providers.add.module")} placeholder={t("providers.add.module.placeholder")} />
</ProviderCommandDialog>
