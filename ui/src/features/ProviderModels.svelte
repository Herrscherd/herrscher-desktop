<script lang="ts">
import { useLocale } from "../i18n/context";
import { ChoiceChip, Notice, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import type { CatalogModel } from "../model/models";
import { awaitsRestart, loadHiddenModels, modelVisibility, setModelHidden } from "../model/modelVisibility";
import type { ProviderCard } from "../model/providers";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import DaemonSection from "./DaemonSection.svelte";
import ProviderEffort from "./ProviderEffort.svelte";
import RestartHint from "./RestartHint.svelte";

interface Props {
  card: ProviderCard;
  daemonOnline: boolean;
}

let { card, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const hiddenRead = daemonResource(() => loadHiddenModels(language), { online: () => daemonOnline });
const write = new SettingsWrite(() => hiddenRead.reload());
const listed = $derived(hiddenRead.value);
const restartNeeded = $derived(card.models.some((model) => awaitsRestart(model, listed)));

async function toggle(model: CatalogModel) {
  const hiding = modelVisibility(model, listed) === "shown";
  await write.run(model.id, () => setModelHidden(model.id, hiding, language));
}

function hintOf(model: CatalogModel): string | undefined {
  if (modelVisibility(model, listed) === "withheld") {
    return t("providers.models.withheld");
  }
  return model.gateway ? t("providers.model.viaGateway", { label: model.label }) : undefined;
}
</script>

<Stack direction="row" align="center" gapCss="var(--space-24)" paddingCss="var(--space-10) var(--space-14)" wrap divided fid={`provider-${card.name}-models`}>
  <Stack direction="column" grow gapCss="var(--space-6)">
    <Text size="base" tone="fg" weight={500}>{t("providers.models")}</Text>
    <Stack direction="row" wrap gapCss="var(--space-4)">
      {#each card.models as model (model.id)}
        {@const visibility = modelVisibility(model, listed)}
        <ChoiceChip
          pressed={visibility === "shown"}
          disabled={visibility === "withheld" || !daemonOnline || hiddenRead.reading?.ok !== true || write.busy !== null}
          title={hintOf(model)}
          onclick={() => void toggle(model)}
        >{model.label}</ChoiceChip>
      {/each}
    </Stack>
    {#if restartNeeded}
      <RestartHint {daemonOnline} />
    {/if}
    {#if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
    <DaemonSection resource={hiddenRead}>
      {#snippet content()}{/snippet}
    </DaemonSection>
  </Stack>
  <ProviderEffort vendor={card.name} {daemonOnline} />
</Stack>
