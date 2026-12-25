<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, SettingRow, Text } from "../lib/ui";
import { loadModels } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import type { HealthSource } from "../model/health.svelte";
import { contextLabel, type ModelOption, modelKey, vendorsOf } from "../model/models";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { modelsRefresh } from "../verbs/catalog";
import ResourcePage from "./ResourcePage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const models = daemonResource(() => loadModels(language).then(readingOfListing), { online: () => daemonOnline });
const write = new SettingsWrite(() => models.reload());

function modelDetail(model: ModelOption): string {
  const context = contextLabel(model.contextWindow);
  return [model.id, context === "" ? "" : t("models.context", { size: context })].filter((part) => part !== "").join(", ");
}
</script>

<ResourcePage
  title={t("settings.nav.models")}
  description={t("models.description")}
  resource={models}
  {write}
  emptyKey="models.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet actions()}
    <Button
      variant="outline"
      size="sm"
      disabled={!daemonOnline || write.busy !== null}
      onclick={() => void write.run("refresh", () => act(modelsRefresh, {}, language))}
    >{t(write.busy === null ? "models.refresh" : "models.refreshing")}</Button>
  {/snippet}
  {#snippet content(listed)}
    {#each vendorsOf(listed) as vendor (vendor)}
      <SettingsSection title={health.vendorName(vendor)}>
        <Card bare>
          {#each listed.filter((model) => model.vendor === vendor) as model, index (modelKey(model))}
            <SettingRow title={model.label} description={modelDetail(model)} divided={index > 0}>
              {#snippet control()}
                {#if model.efforts.length > 0}
                  <Text size="sm" tone="di">{t("models.efforts", { efforts: model.efforts.join(", ") })}</Text>
                {/if}
              {/snippet}
            </SettingRow>
          {/each}
        </Card>
      </SettingsSection>
    {/each}
  {/snippet}
</ResourcePage>
