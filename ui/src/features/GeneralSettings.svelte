<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Notice, SettingRow, Text } from "../lib/ui";
import { loadConfigValues } from "../model/configValues";
import { daemonLanguages } from "../model/daemonLanguage";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { act } from "../verbs/call";
import { setLang } from "../verbs/catalog";
import ConfigFields from "./ConfigFields.svelte";
import type { ConfigField } from "./configFields";
import ResourcePage from "./ResourcePage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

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
const languageWrite = new SettingsWrite(async () => undefined);
let chosen = $state<string | null>(null);

async function choose(value: string) {
  if (await languageWrite.run(value, () => act(setLang, { lang: value }, language))) {
    chosen = value;
  }
}
</script>

<ResourcePage title={t("settings.nav.general")} description={t("general.description")} resource={values} {write}>
  {#snippet before()}
    <Card bare>
      <SettingRow title={t("general.language")} description={t("general.language.description")} wrap>
        {#snippet control()}
          {#each daemonLanguages as entry (entry.value)}
            <Button
              variant="outline"
              size="sm"
              disabled={!daemonOnline || languageWrite.busy !== null}
              onclick={() => void choose(entry.value)}
            >{t(entry.label)}</Button>
          {/each}
        {/snippet}
      </SettingRow>
    </Card>
    {#if languageWrite.failure !== null}
      <Notice lead={failureLead(languageWrite.failure, t)} detail={failureDetail(languageWrite.failure, t)} />
    {:else if chosen !== null}
      <Text size="sm" tone="ok" role="status">{t("general.language.saved")}</Text>
    {/if}
  {/snippet}
  {#snippet content(read)}
    <SettingsSection title={t("general.diagnostics")}>
      <ConfigFields {fields} values={read} {write} />
    </SettingsSection>
  {/snippet}
</ResourcePage>
