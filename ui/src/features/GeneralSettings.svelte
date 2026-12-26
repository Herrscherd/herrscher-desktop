<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Notice, Segmented, SettingRow } from "../lib/ui";
import { loadConfigValues } from "../model/configValues";
import { type DaemonLanguage, daemonLanguages } from "../model/daemonLanguage";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { setLang } from "../verbs/catalog";
import ConfigFields from "./ConfigFields.svelte";
import type { ConfigField } from "./configFields";
import ResourcePage from "./ResourcePage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

let { daemonOnline, health }: Pick<SettingsPageProps, "daemonOnline" | "health"> = $props();

const fields = [
  {
    key: "telemetry.enabled",
    kind: "flag",
    fallback: true,
    title: "general.telemetry",
    description: "general.telemetry.description",
  },
] as const satisfies readonly ConfigField[];

const { language, t } = useLocale();
const values = daemonResource(() => loadConfigValues(fields.map((field) => field.key), language), { online: () => daemonOnline });
const write = new SettingsWrite(() => values.reload());
const languageWrite = new SettingsWrite(() => health.refresh(language));
let written = $state<DaemonLanguage | null>(null);
const languageOptions = daemonLanguages.map((entry) => ({ value: entry.value, label: t(entry.label) }));
const active = $derived(health.snapshot?.daemon.language ?? written);

async function choose(value: DaemonLanguage) {
  if (await languageWrite.run(value, () => act(setLang, { lang: value }, language))) {
    written = value;
  }
}
</script>

<ResourcePage title={t("settings.nav.general")} description={t("general.description")} resource={values} {write}>
  {#snippet before()}
    <Card bare>
      <SettingRow
        title={t("general.language")}
        description={t(active === null ? "general.language.unknown" : "general.language.description")}
        wrap
      >
        {#snippet control()}
          <Segmented
            wrap
            label={t("general.language")}
            options={languageOptions}
            value={active ?? undefined}
            onselect={(value) => void choose(value)}
          />
        {/snippet}
      </SettingRow>
    </Card>
    {#if languageWrite.failure !== null}
      <Notice lead={failureLead(languageWrite.failure, t)} detail={failureDetail(languageWrite.failure, t)} />
    {/if}
  {/snippet}
  {#snippet content(read)}
    <SettingsSection title={t("general.diagnostics")}>
      <ConfigFields {fields} values={read} {write} />
    </SettingsSection>
  {/snippet}
</ResourcePage>
