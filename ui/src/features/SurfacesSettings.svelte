<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Globe, Icon, PhoneGlyph, Segmented, Select, SettingRow, SquareTerminal, Switch } from "../lib/ui";
import { loadSurfaceDevices, loadSurfaceSettings } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import {
  type BrowserSurface,
  backgroundChoices,
  type DriveMode,
  deviceAddCall,
  domainAddCall,
  domainRemoveCall,
  engineChoices,
  type SurfaceChange,
  shellChoices,
  surfaceSetCall,
  type TerminalSurface,
} from "../model/surfaceSettings";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import SurfaceDevices from "./SurfaceDevices.svelte";
import SurfaceDomains from "./SurfaceDomains.svelte";
import type { SettingsPageProps } from "./settingsPageProps";

interface Props {
  daemonOnline: SettingsPageProps["daemonOnline"];
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const settings = daemonResource(() => loadSurfaceSettings(language), online);
const devices = daemonResource(() => loadSurfaceDevices(language), online);

const write = new SettingsWrite(() => settings.reload());
const deviceWrite = new SettingsWrite(() => devices.reload());
let refused = $state<{ field: SurfaceChange["field"]; text: string } | null>(null);
let revision = $state(0);
let domainProblem = $state<string | null>(null);
let deviceProblem = $state<{ id: string; text: string } | null>(null);
const busy = $derived(write.busy !== null);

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

function busyDeviceId(): string | null {
  const key = deviceWrite.busy;
  return key?.startsWith("device:") ? key.slice("device:".length) : null;
}

async function addDevice(id: string) {
  deviceProblem = null;
  const added = await deviceWrite.run(`device:${id}`, () => callFailure(deviceAddCall(id), language));
  if (!added && deviceWrite.failure !== null) {
    deviceProblem = { id, text: failureText(deviceWrite.failure, t) };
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
  if (seconds === 0) {
    return t("surfaces.background.never");
  }
  const duration = seconds % 60 === 0 ? t("time.minutes", { count: seconds / 60 }) : t("time.seconds", { count: seconds });
  return t("surfaces.background.after", { duration });
}

function groupsOf(options: { value: string; label: string }[]) {
  return [{ label: null, options }];
}

function engineGroups(browser: BrowserSurface) {
  return groupsOf(engineChoices(browser).map((engine) => ({ value: engine.id, label: engine.name })));
}

function shellGroups(terminal: TerminalSurface) {
  return groupsOf(shellChoices(terminal).map((shell) => ({ value: shell, label: shell })));
}

function backgroundGroups(terminal: TerminalSurface) {
  return groupsOf(
    backgroundChoices(terminal.backgroundAfterSeconds).map((seconds) => ({
      value: String(seconds),
      label: backgroundLabel(seconds),
    })),
  );
}
</script>

<SettingsPage title={t("settings.nav.surfaces")} description={t("surfaces.description")}>
  <DaemonSection resource={settings} loadingKey="surfaces.settings.loading" offlineKey="surfaces.settings.unknown">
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
                  <Select framed leading="body" label={t("surfaces.engine.title")} width="var(--size-240)" groups={engineGroups(current.browser)} disabled={!daemonOnline || busy} bind:value={() => current.browser.engine ?? "", (value: string) => void change({ field: "engine", value })} />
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
            <Icon glyph={SquareTerminal} size={13} tone="mu" />
          {/snippet}
          <Card fid="surfaces-terminal" bare clip>
            {#if current.terminal.shell !== null}
              <SettingRow wrap title={t("surfaces.shell.title")} description={t("surfaces.shell.description")} problem={problemOf("shell")} problemId="surface-shell-problem">
                {#snippet control()}
                  <Select framed leading="body" label={t("surfaces.shell.title")} mono width="var(--size-140)" groups={shellGroups(current.terminal)} disabled={!daemonOnline || busy} bind:value={() => current.terminal.shell ?? "", (value: string) => void change({ field: "shell", value })} />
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
                  <Select framed leading="body" label={t("surfaces.background.title")} width="var(--size-210)" groups={backgroundGroups(current.terminal)} disabled={!daemonOnline || busy} bind:value={() => String(current.terminal.backgroundAfterSeconds ?? 0), (value: string) => void change({ field: "backgroundAfter", value: Number(value) })} />
                {/snippet}
              </SettingRow>
            {/if}
          </Card>
        </SettingsSection>
      {/key}
    {/snippet}
  </DaemonSection>

  <DaemonSection resource={devices} loadingKey="surfaces.devices.loading" offlineKey="surfaces.devices.unknown">
    {#snippet content(list)}
      <SettingsSection title={t("surfaces.devices.title")}>
        {#snippet mark()}
          <Icon glyph={PhoneGlyph} size={13} tone="mu" />
        {/snippet}
        <Card fid="surfaces-devices" bare clip>
          <SurfaceDevices devices={list} busyId={busyDeviceId()} disabled={!daemonOnline} problemOf={(id) => (deviceProblem?.id === id ? deviceProblem.text : undefined)} onadd={(id) => void addDevice(id)} />
        </Card>
      </SettingsSection>
    {/snippet}
  </DaemonSection>
</SettingsPage>
