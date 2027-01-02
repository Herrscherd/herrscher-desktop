<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Globe, Icon, Segmented, Select, SettingRow, Switch, Terminal } from "../lib/ui";
import { loadSurfaceSettings } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import {
  type DriveMode,
  domainAddCall,
  domainRemoveCall,
  type SurfaceChange,
  type SurfaceSettings,
  surfaceSetCall,
} from "../model/surfaceSettings";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import SurfaceDomains from "./SurfaceDomains.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

interface Props {
  daemonOnline: SettingsPageProps["daemonOnline"];
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const settings = daemonResource(() => loadSurfaceSettings(language), online);

const write = new SettingsWrite(() => settings.reload());
let refused = $state<{ field: SurfaceChange["field"]; text: string } | null>(null);
let revision = $state(0);
let domainProblem = $state<string | null>(null);
const busy = $derived(write.busy !== null);

const backgroundOptions = [0, 60, 120, 300, 600];

function problemOf(field: SurfaceChange["field"]): string | undefined {
  return refused?.field === field ? refused.text : undefined;
}

async function change(next: SurfaceChange) {
  refused = null;
  const saved = await write.run(next.field, () => callFailure(surfaceSetCall(next), language));
  if (!saved && write.failure !== null) {
    refused = { field: next.field, text: failureText(write.failure, t) };
    revision += 1;
  }
}

async function addDomain(pattern: string) {
  domainProblem = null;
  const added = await write.run(`domain:${pattern}`, () => callFailure(domainAddCall(pattern), language));
  if (!added && write.failure !== null) {
    domainProblem = failureText(write.failure, t);
    revision += 1;
  }
}

async function removeDomain(pattern: string) {
  domainProblem = null;
  const removed = await write.run(`domain:${pattern}`, () => callFailure(domainRemoveCall(pattern), language));
  if (!removed && write.failure !== null) {
    domainProblem = failureText(write.failure, t);
    revision += 1;
  }
}

function driveOptions() {
  const modes: DriveMode[] = ["ask", "always", "never"];
  const labels: Record<DriveMode, string> = {
    ask: t("surfaces.drive.ask"),
    always: t("surfaces.drive.always"),
    never: t("surfaces.drive.never"),
  };
  return modes.map((mode) => ({ value: mode, label: labels[mode] }));
}

function backgroundLabel(seconds: number): string {
  return seconds === 0 ? t("surfaces.background.never") : t("surfaces.background.after", { minutes: seconds / 60 });
}

function groupsOf(options: { value: string; label: string }[]) {
  return [{ label: null, options }];
}

function engineGroups(current: SurfaceSettings) {
  return groupsOf(current.browser.engines.map((engine) => ({ value: engine.id, label: engine.name })));
}

function shellGroups(current: SurfaceSettings) {
  return groupsOf(current.terminal.shells.map((shell) => ({ value: shell, label: shell })));
}

function backgroundGroups() {
  return groupsOf(backgroundOptions.map((seconds) => ({ value: String(seconds), label: backgroundLabel(seconds) })));
}
</script>

<SettingsPage title={t("settings.nav.surfaces")} description={t("surfaces.description")}>
  <DaemonSection resource={settings} loadingKey="surfaces.unknown" offlineKey="surfaces.unknown">
    {#snippet content(current)}
      {#key revision}
        <SettingsSection title={t("surfaces.browser.title")}>
          {#snippet mark()}
            <Icon glyph={Globe} size={13} tone="mu" />
          {/snippet}
          <Card fid="surfaces-browser" bare clip>
            {#if current.browser.engine !== null}
              <SettingRow wrap title={t("surfaces.engine.title")} description={t("surfaces.engine.description")} problem={problemOf("engine")} problemId="surface-engine-problem">
                {#snippet control()}
                  <Select label={t("surfaces.engine.title")} width="var(--size-230)" groups={engineGroups(current)} disabled={!daemonOnline || busy} bind:value={() => current.browser.engine ?? "", (value: string) => void change({ field: "engine", value })} />
                {/snippet}
              </SettingRow>
            {/if}
            {#if current.browser.drive !== null}
              <SettingRow wrap divided title={t("surfaces.drive.title")} description={t("surfaces.drive.description")} problem={problemOf("drive")} problemId="surface-drive-problem">
                {#snippet control()}
                  <Segmented label={t("surfaces.drive.title")} options={driveOptions()} value={current.browser.drive ?? undefined} disabled={!daemonOnline || busy} onselect={(value: DriveMode) => void change({ field: "drive", value })} />
                {/snippet}
              </SettingRow>
            {/if}
            <SettingRow wrap divided title={t("surfaces.domains.title")} description={t("surfaces.domains.description")}>
              {#snippet control()}
                <SurfaceDomains domains={current.browser.domains} adding={write.busy?.startsWith("domain:") ?? false} disabled={!daemonOnline || busy} problem={domainProblem ?? undefined} onadd={(pattern) => void addDomain(pattern)} onremove={(domain) => void removeDomain(domain)} />
              {/snippet}
            </SettingRow>
            {#if current.browser.captures !== null}
              <SettingRow wrap divided title={t("surfaces.captures.title")} description={t("surfaces.captures.description")} problem={problemOf("captures")} problemId="surface-captures-problem">
                {#snippet control()}
                  <Switch label={t("surfaces.captures.title")} checked={current.browser.captures ?? false} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "captures", value })} />
                {/snippet}
              </SettingRow>
            {/if}
          </Card>
        </SettingsSection>

        <SettingsSection title={t("surfaces.terminal.title")}>
          {#snippet mark()}
            <Icon glyph={Terminal} size={13} tone="mu" />
          {/snippet}
          <Card fid="surfaces-terminal" bare clip>
            {#if current.terminal.shell !== null}
              <SettingRow wrap title={t("surfaces.shell.title")} description={t("surfaces.shell.description")} problem={problemOf("shell")} problemId="surface-shell-problem">
                {#snippet control()}
                  <Select label={t("surfaces.shell.title")} mono width="var(--size-140)" groups={shellGroups(current)} disabled={!daemonOnline || busy} bind:value={() => current.terminal.shell ?? "", (value: string) => void change({ field: "shell", value })} />
                {/snippet}
              </SettingRow>
            {/if}
            {#if current.terminal.agentTabs !== null}
              <SettingRow wrap divided title={t("surfaces.agentTabs.title")} description={t("surfaces.agentTabs.description")} problem={problemOf("agentTabs")} problemId="surface-agent-tabs-problem">
                {#snippet control()}
                  <Switch label={t("surfaces.agentTabs.title")} checked={current.terminal.agentTabs ?? false} disabled={!daemonOnline || busy} onchange={(value: boolean) => void change({ field: "agentTabs", value })} />
                {/snippet}
              </SettingRow>
            {/if}
            {#if current.terminal.backgroundAfterSeconds !== null}
              <SettingRow wrap divided title={t("surfaces.background.title")} description={t("surfaces.background.description")} problem={problemOf("backgroundAfter")} problemId="surface-background-problem">
                {#snippet control()}
                  <Select label={t("surfaces.background.title")} width="var(--size-210)" groups={backgroundGroups()} disabled={!daemonOnline || busy} bind:value={() => String(current.terminal.backgroundAfterSeconds ?? 0), (value: string) => void change({ field: "backgroundAfter", value: Number(value) })} />
                {/snippet}
              </SettingRow>
            {/if}
          </Card>
        </SettingsSection>
      {/key}
    {/snippet}
  </DaemonSection>
</SettingsPage>
