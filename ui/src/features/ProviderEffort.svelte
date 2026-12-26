<script lang="ts">
import { useLocale } from "../i18n/context";
import { Notice, Segmented, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { effortText } from "../model/efforts";
import { failureDetail, failureLead } from "../model/failure";
import { draftsOf, loadPluginSettings, readonlyCauseOf } from "../model/pluginSettings";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { settingsSet } from "../verbs/catalog";

interface Props {
  vendor: string;
  daemonOnline: boolean;
}

let { vendor, daemonOnline }: Props = $props();

const effortKey = "effort";
const { language, t } = useLocale();
const settings = daemonResource(() => loadPluginSettings(language, vendor, [effortKey]), { online: () => daemonOnline, key: () => vendor });
const write = new SettingsWrite(() => settings.reload());
const spec = $derived(settings.value?.spec.settings.find((setting) => setting.key === effortKey));
const options = $derived((spec?.choices ?? []).map((choice) => ({ value: choice.value, label: effortText(choice.value, t) })));
const current = $derived(settings.value === null ? undefined : draftsOf(settings.value).values[effortKey]);
const writable = $derived(settings.value !== null && readonlyCauseOf(settings.value.role, settings.value.current) === null);

function choose(value: string) {
  void write.run(effortKey, () => act(settingsSet, { plugin: vendor, key: effortKey, value }, language));
}
</script>

{#if options.length > 0}
  <Stack direction="column" gapCss="var(--space-6)">
    <Stack direction="row" align="center" gapCss="var(--space-24)">
      <Text size="sm" tone="di">{t("providers.effort")}</Text>
      {#if writable}
        <Segmented label={t("providers.effort")} {options} value={current} onselect={choose} />
      {:else}
        <Text size="sm" tone="tx">{effortText(current ?? "", t)}</Text>
      {/if}
    </Stack>
    {#if write.failure !== null}
      <Notice lead={failureLead(write.failure, t)} detail={failureDetail(write.failure, t)} />
    {/if}
  </Stack>
{/if}
