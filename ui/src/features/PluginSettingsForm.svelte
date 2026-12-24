<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Banner, Button, Notice, SectionToggle, Stack, Text } from "../lib/ui";
import { pluginText } from "../model/blockText";
import { daemonResource } from "../model/daemonResource.svelte";
import {
  draftsOf,
  type FormDrafts,
  failedSaves,
  followDrafts,
  forgetSentSecrets,
  groupsOf,
  loadPluginSettings,
  needsRestart,
  type PluginSettingsPage,
  pendingChanges,
  readonlyCauseOf,
  type SaveResult,
  type SettingSpec,
  type SettingsSpec,
  saveSettings,
  shownValueOf,
} from "../model/pluginSettings";
import DaemonSection from "./DaemonSection.svelte";
import SettingInput from "./SettingInput.svelte";

interface Props {
  kind: string;
  keys: string[];
  daemonOnline: boolean;
}

let { kind, keys, daemonOnline }: Props = $props();

const { language, t, tp } = useLocale();
const formKey = $derived(JSON.stringify([kind, keys]));
const page = daemonResource(() => loadPluginSettings(language, kind, keys), {
  online: () => daemonOnline,
  key: () => formKey,
});

let drafts = $state<FormDrafts>({ values: {}, cleared: {} });
let lastSave = $state<SaveResult[]>([]);
let saving = $state(false);
let reference: FormDrafts = { values: {}, cleared: {} };

$effect(() => {
  void formKey;
  untrack(() => {
    reference = { values: {}, cleared: {} };
    drafts = { values: {}, cleared: {} };
    lastSave = [];
  });
});

$effect(() => {
  const reading = page.reading;
  if (reading === null || !reading.ok) {
    return;
  }
  untrack(() => {
    drafts = followDrafts(drafts, reference, reading.value);
    reference = draftsOf(reading.value);
  });
});

const loaded = $derived(page.value);
const groups = $derived(loaded === null ? [] : groupsOf(loaded.spec.settings));
const changes = $derived(
  loaded === null ? [] : pendingChanges(loaded.spec, loaded.current, drafts),
);
const blocked = $derived(changes.some((change) => change.error !== null));
const cause = $derived(loaded === null ? null : readonlyCauseOf(loaded.role, loaded.current));
const readonly = $derived(loaded === null || cause !== null);
const failures = $derived(failedSaves(lastSave));

async function save() {
  if (loaded === null || readonly || blocked || saving || changes.length === 0) {
    return;
  }
  const spec = loaded.spec;
  const sent: FormDrafts = { values: { ...drafts.values }, cleared: { ...drafts.cleared } };
  saving = true;
  lastSave = await saveSettings(language, kind, changes);
  drafts = forgetSentSecrets(spec, drafts, sent);
  saving = false;
  if (failures.length === 0) {
    reference = forgetSentSecrets(spec, sent, sent);
    await page.reload();
  }
}

function revert() {
  if (loaded !== null) {
    drafts = draftsOf(loaded);
    reference = draftsOf(loaded);
    lastSave = [];
  }
}

function draftOf(key: string): string {
  return drafts.values[key] ?? "";
}

function clear(key: string, clearing: boolean) {
  drafts.cleared[key] = clearing;
  if (clearing) {
    drafts.values[key] = "";
  }
}

function titleOf(setting: SettingSpec): string {
  const label = pluginText(setting.label, (key) => tp(kind, key));
  return label === "" ? setting.key : label;
}

function titleOfKey(key: string): string {
  const setting = loaded?.spec.settings.find((item) => item.key === key);
  return setting === undefined ? key : titleOf(setting);
}

function settingsOf(spec: SettingsSpec, group: string, advanced: boolean): SettingSpec[] {
  return spec.settings.filter((setting) => setting.group === group && setting.advanced === advanced);
}
</script>

{#snippet field(setting: SettingSpec)}
  <SettingInput
    {kind}
    spec={setting}
    title={titleOf(setting)}
    bind:value={() => draftOf(setting.key), (next) => (drafts.values[setting.key] = next)}
    clearing={drafts.cleared[setting.key] === true}
    shown={shownValueOf(setting, loaded?.current ?? null)}
    error={changes.find((change) => change.key === setting.key)?.error ?? null}
    {readonly}
    onclear={(clearing) => {
      clear(setting.key, clearing);
    }}
  />
{/snippet}

<Stack direction="column" gap={4}>
  <DaemonSection
    resource={page}
    loadingKey="pluginSettings.loading"
    offlineKey="pluginSettings.offline"
    emptyKey="pluginSettings.empty"
    isEmpty={(value) => value.spec.settings.length === 0}
    content={form}
  />
</Stack>

{#snippet form(value: PluginSettingsPage)}
  {#if value.spec.settings.length > 0}
    {#if cause === "role_unknown"}
      <Banner tone="info" lead={t("pluginSettings.readonly.unknownRole.lead")} detail={t("pluginSettings.readonly.unknownRole.detail")} />
    {:else if cause === "role"}
      <Banner tone="info" lead={t("pluginSettings.readonly.role.lead")} detail={t("pluginSettings.readonly.role.detail")} />
    {:else if cause === "values"}
      <Banner tone="info" lead={t("pluginSettings.readonly.values.lead")} detail={t("pluginSettings.readonly.values.detail")} />
    {/if}
    {#each groups as group (group)}
      <Stack direction="column" gap={2}>
        {#if group !== ""}
          <Text as="h3" weight={600}>{tp(kind, group)}</Text>
        {/if}
        {#each settingsOf(value.spec, group, false) as setting (setting.key)}
          {@render field(setting)}
        {/each}
        {#if settingsOf(value.spec, group, true).length > 0}
          <SectionToggle title={t("pluginSettings.advanced")} open={false}>
            {#each settingsOf(value.spec, group, true) as setting (setting.key)}
              {@render field(setting)}
            {/each}
          </SectionToggle>
        {/if}
      </Stack>
    {/each}
    {#if !readonly && changes.length > 0}
      <Stack direction="row" gap={2} align="center" justify="end">
        <Button variant="ghost" size="sm" disabled={saving} onclick={revert}>{t("pluginSettings.revert")}</Button>
        <Button variant="primary" size="sm" disabled={blocked || saving} onclick={save}>
          {saving ? t("pluginSettings.saving") : t("pluginSettings.save")}
        </Button>
      </Stack>
    {/if}
    {#each failures as failure (failure.key)}
      <Notice lead={failure.detail} detail={titleOfKey(failure.key)} />
    {/each}
    {#if failures.length > 0}
      <Text size="sm" tone="err">{t("pluginSettings.saveFailed")}</Text>
    {:else if lastSave.length > 0 && needsRestart(lastSave)}
      <Banner tone="info" lead={t("pluginSettings.restart.lead")} detail={t("pluginSettings.restart.detail")} />
    {:else if lastSave.length > 0}
      <Text size="sm" tone="ok">{t("pluginSettings.saved")}</Text>
    {/if}
  {/if}
{/snippet}
