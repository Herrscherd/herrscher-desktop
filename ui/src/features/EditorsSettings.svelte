<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Code, Kbd, RefreshCw, Select, SettingRow, Stack, Switch, Text } from "../lib/ui";
import { detectEditors, loadEditorSettings, loadEditors } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { type Editor, type EditorChange, type EditorSettings, editorSetCall, shortcutKeys } from "../model/editors";
import { failureText } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { callFailure } from "../verbs/call";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";
import EditorRow from "./EditorRow.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

interface Props {
  daemonOnline: SettingsPageProps["daemonOnline"];
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const editors = daemonResource(() => loadEditors(language), online);
const settings = daemonResource(() => loadEditorSettings(language), online);

async function reloadAll() {
  await Promise.all([editors.reload(), settings.reload()]);
}

const write = new SettingsWrite(reloadAll);
let refused = $state<{ field: EditorChange["field"]; text: string } | null>(null);
let revision = $state(0);
let installFailure = $state<{ id: string; text: string } | null>(null);
let redetectFailure = $state<string | null>(null);

function problemOf(field: EditorChange["field"]): string | undefined {
  return refused?.field === field ? refused.text : undefined;
}

async function change(next: EditorChange) {
  refused = null;
  const saved = await write.run(next.field, () => callFailure(editorSetCall(next), language));
  if (!saved && write.failure !== null) {
    refused = { field: next.field, text: failureText(write.failure, t) };
    revision += 1;
  }
}

async function install(editor: Editor) {
  installFailure = null;
  const installed = await write.run(editor.id, () => callFailure(editor.install, language));
  if (!installed && write.failure !== null) {
    installFailure = { id: editor.id, text: failureText(write.failure, t) };
  }
}

async function redetect() {
  const detected = await detectEditors(language);
  if (!detected.ok) {
    redetectFailure = failureText(detected.failure, t);
    return;
  }
  redetectFailure = null;
  await editors.reload();
}

function groupsOf(list: readonly Editor[]) {
  return [
    {
      label: null,
      options: list.map((editor) => ({
        value: editor.id,
        label: editor.name,
        disabled: editor.state === "missing" || editor.state === "manual",
      })),
    },
  ];
}

const busy = $derived(write.busy !== null);
</script>

{#snippet openWithControl(current: EditorSettings, list: readonly Editor[])}
  {#snippet openWithFace()}
    <BrandMark name={current.openWith} size="logo" />
    <Text size="md">{list.find((editor) => editor.id === current.openWith)?.name ?? current.openWith}</Text>
  {/snippet}
  <Select
    framed
    width="var(--size-180)"
    label={t("editors.openWith.title")}
    groups={groupsOf(list)}
    disabled={!daemonOnline || busy}
    face={openWithFace}
    bind:value={() => current.openWith, (value: string) => void change({ field: "openWith", value })}
  />
{/snippet}

<SettingsPage title={t("settings.nav.editors")} description={t("editors.description")} headGapCss="var(--space-16)">
  {#snippet actions()}
    <Button variant="outline" size="sm" label={t("editors.redetect")} icon={RefreshCw} iconSize={13} disabled={!daemonOnline || busy} onclick={() => void redetect()}>{t("editors.redetect")}</Button>
  {/snippet}

  {#if redetectFailure !== null}
    <Text size="xs" tone="err">{redetectFailure}</Text>
  {/if}
  <DaemonSection resource={editors} loadingKey="editors.list.unknown" offlineKey="editors.list.unknown">
    {#snippet content(list)}
      <Card fid="editors-table" bare clip>
        <Stack direction="row" align="center" gapCss="var(--space-24)" paddingCss="0 var(--space-10) 0 var(--space-14)" minHeight="var(--space-32)" wash="foot">
          <Stack paddingCss="0 0 0 var(--size-40)" grow>
            <Text size="xs" weight={500} tone="di">{t("editors.table.editor")}</Text>
          </Stack>
          <Text size="xs" weight={500} tone="di">{t("editors.table.extension")}</Text>
        </Stack>
        {#each list as editor (editor.id)}
          <EditorRow {editor} installing={write.busy === editor.id} problem={installFailure?.id === editor.id ? installFailure.text : undefined} disabled={!daemonOnline || busy} onchoose={(id) => void change({ field: "openWith", value: id })} oninstall={(target) => void install(target)} />
        {/each}
      </Card>
    {/snippet}
  </DaemonSection>

  <SettingsSection title={t("editors.from.app")}>
    <DaemonSection resource={settings} loadingKey="editors.settings.unknown" offlineKey="editors.settings.unknown">
      {#snippet content(current)}
        {#key revision}
          <Card bare clip>
            <SettingRow wrap title={t("editors.openWith.title")} description={t("editors.openWith.description")} figure="session.go:142" figureMono problem={problemOf("openWith")} problemId="editor-open-with-problem">
              {#snippet control()}
                {@render openWithControl(current, editors.value ?? [])}
              {/snippet}
            </SettingRow>
            <SettingRow wrap divided title={t("editors.worktree.title")} description={t("editors.worktree.description")} problem={problemOf("worktreeWindow")} problemId="editor-worktree-problem">
              {#snippet control()}
                <Switch label={t("editors.worktree.title")} checked={current.worktreeWindow} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "worktreeWindow", value })} />
              {/snippet}
            </SettingRow>
          </Card>
        {/key}
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <SettingsSection title={t("editors.from.editor")}>
    <DaemonSection resource={settings} loadingKey="editors.settings.unknown" offlineKey="editors.settings.unknown">
      {#snippet content(current)}
        {#key revision}
          <Card bare clip>
            <SettingRow wrap title={t("editors.selection.title")} description={t("editors.selection.description")}>
              {#snippet control()}
                <Stack direction="row" align="center" gapCss="var(--space-10)">
                  {#each shortcutKeys(current.selection) as key (key)}
                    <Kbd>{key}</Kbd>
                  {/each}
                </Stack>
              {/snippet}
            </SettingRow>
            <SettingRow wrap divided title={t("editors.inline.title")} description={t("editors.inline.description")} problem={problemOf("inlineDiffs")} problemId="editor-inline-problem">
              {#snippet control()}
                <Switch label={t("editors.inline.title")} checked={current.inlineDiffs} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "inlineDiffs", value })} />
              {/snippet}
            </SettingRow>
            <SettingRow wrap divided title={t("editors.approvals.title")} description={t("editors.approvals.description")} problem={problemOf("approvals")} problemId="editor-approvals-problem">
              {#snippet control()}
                <Switch label={t("editors.approvals.title")} checked={current.approvals} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "approvals", value })} />
              {/snippet}
            </SettingRow>
            <SettingRow wrap divided title={t("editors.mcp.title")} description={t("editors.mcp.description")} problem={problemOf("mcpServer")} problemId="editor-mcp-problem">
              {#snippet control()}
                <Code>herrscher mcp</Code>
                <Switch label={t("editors.mcp.title")} checked={current.mcpServer} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "mcpServer", value })} />
              {/snippet}
            </SettingRow>
          </Card>
        {/key}
      {/snippet}
    </DaemonSection>
  </SettingsSection>
</SettingsPage>
