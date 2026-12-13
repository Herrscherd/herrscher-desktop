<script lang="ts">
import { useLocale } from "../i18n/context";
import { Banner, Button, Notice, SectionToggle, Stack, Text } from "../lib/ui";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import {
  draftsOf,
  type FormDrafts,
  failedSaves,
  groupsOf,
  loadPluginSettings,
  needsRestart,
  type PluginSettingsPage,
  pendingChanges,
  type SaveResult,
  type SettingSpec,
  saveSettings,
} from "../model/pluginSettings";
import SettingInput from "./SettingInput.svelte";

interface Props {
  kind: string;
}

let { kind }: Props = $props();

const { language, t, tp } = useLocale();
const startLoad = latestRequests();

let page = $state<Reading<PluginSettingsPage> | null>(null);
let drafts = $state<FormDrafts>({ values: {}, cleared: {} });
let results = $state<SaveResult[]>([]);
let saving = $state(false);

const loaded = $derived(page?.ok ? page.value : null);
const groups = $derived(loaded === null ? [] : groupsOf(loaded.spec.settings));
const changes = $derived(
  loaded === null ? [] : pendingChanges(loaded.spec, loaded.current, drafts),
);
const blocked = $derived(changes.some((change) => change.error !== null));
const readonly = $derived(loaded !== null && loaded.current === null);
const failures = $derived(failedSaves(results));

$effect(() => {
  void reload(kind);
});

async function reload(plugin: string) {
  await applyLatest(startLoad, () => loadPluginSettings(language, plugin), (next) => {
    page = next;
    results = [];
    if (next.ok) {
      drafts = draftsOf(next.value);
    }
  });
}

async function save() {
  if (loaded === null || blocked || saving || changes.length === 0) {
    return;
  }
  saving = true;
  results = await saveSettings(language, kind, changes);
  saving = false;
  if (failures.length === 0) {
    await reload(kind);
  }
}

function revert() {
  if (loaded !== null) {
    drafts = draftsOf(loaded);
    results = [];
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

function titleOf(key: string): string {
  const setting = loaded?.spec.settings.find((item) => item.key === key);
  return setting === undefined || setting.label === "" ? key : tp(kind, setting.label);
}

function settingsOf(group: string, advanced: boolean) {
  return (loaded?.spec.settings ?? []).filter(
    (setting) => setting.group === group && setting.advanced === advanced,
  );
}
</script>

{#snippet field(setting: SettingSpec)}
  <SettingInput
    {kind}
    spec={setting}
    bind:value={() => draftOf(setting.key), (next) => (drafts.values[setting.key] = next)}
    clearing={drafts.cleared[setting.key] === true}
    current={loaded?.current?.find((item) => item.key === setting.key)}
    error={changes.find((change) => change.key === setting.key)?.error ?? null}
    {readonly}
    onclear={(clearing) => {
      clear(setting.key, clearing);
    }}
  />
{/snippet}

<Stack direction="column" gap={4}>
  {#if page === null}
    <Text tone="di">{t("pluginSettings.loading")}</Text>
  {:else if !page.ok}
    <Notice
      lead={t(`failure.${page.failure.code}`)}
      detail={page.failure.detail === "" ? t("daemon.noDetail") : page.failure.detail}
    />
  {:else if loaded !== null && loaded.spec.settings.length === 0}
    <Text tone="di">{t("pluginSettings.empty")}</Text>
  {:else if loaded !== null}
    {#if readonly}
      <Banner tone="info" lead={t("pluginSettings.readonly.lead")} detail={t("pluginSettings.readonly.detail")} />
    {/if}
    {#each groups as group (group)}
      <Stack direction="column" gap={2}>
        {#if group !== ""}
          <Text as="h3" weight={600}>{tp(kind, group)}</Text>
        {/if}
        {#each settingsOf(group, false) as setting (setting.key)}
          {@render field(setting)}
        {/each}
        {#if settingsOf(group, true).length > 0}
          <SectionToggle title={t("pluginSettings.advanced")} open={false}>
            {#each settingsOf(group, true) as setting (setting.key)}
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
      <Notice lead={failure.detail === "" ? t("daemon.noDetail") : failure.detail} detail={titleOf(failure.key)} />
    {/each}
    {#if failures.length > 0}
      <Text size="sm" tone="err">{t("pluginSettings.saveFailed")}</Text>
    {:else if results.length > 0 && needsRestart(results)}
      <Banner tone="info" lead={t("pluginSettings.restart.lead")} detail={t("pluginSettings.restart.detail")} />
    {:else if results.length > 0}
      <Text size="sm" tone="ok">{t("pluginSettings.saved")}</Text>
    {/if}
  {/if}
</Stack>
