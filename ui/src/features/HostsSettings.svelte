<script lang="ts">
import { type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Notice, Plus, Preformatted, Segmented, SquareTerminal, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead, failureText } from "../model/failure";
import type { HostAction } from "../model/hostActions";
import { type HostBoard, loadHostBoard } from "../model/hostBoard";
import { type HostLimitChange, hostLimitCall, parseTypedMemory } from "../model/hostLimits";
import { defaultHostCall, movePolicyCall, projectsWithoutHost } from "../model/hostPlacement";
import { type HostSetting, parseSessionCap, setSharedFullPolicy } from "../model/hostSettings";
import {
  checkHostCall,
  type FullPolicy,
  type HostRow,
  hostProvisionCall,
  hostRemoveCall,
  hostStartCall,
  hostTrustCommands,
  localHostName,
  remoteHostsOf,
  setMaxSessionsCall,
} from "../model/hosts";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { callFailure, callOf, type PluginCall, sendCall, type VerbCall } from "../verbs/call";
import { projectHostAdd } from "../verbs/catalog";
import { replyText } from "../verbs/reply";
import DaemonSection from "./DaemonSection.svelte";
import HostAccountsDialog from "./HostAccountsDialog.svelte";
import HostAddDialog from "./HostAddDialog.svelte";
import HostConfirmDialog from "./HostConfirmDialog.svelte";
import HostLimitsCard from "./HostLimitsCard.svelte";
import HostMoveDialog from "./HostMoveDialog.svelte";
import HostPlacementCard from "./HostPlacementCard.svelte";
import HostRuleDialog from "./HostRuleDialog.svelte";
import HostShareDialog from "./HostShareDialog.svelte";
import HostsTable from "./HostsTable.svelte";
import HostTerminalDialog from "./HostTerminalDialog.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  daemonOnline: boolean;
}

type HostDialog = Exclude<HostAction, "start" | "check">;

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const board = daemonResource(() => loadHostBoard(language), { online: () => daemonOnline });
const write = new SettingsWrite(() => board.reload());
let chosen = $state(localHostName);
let pageDialog = $state<"add" | "terminal" | "rule" | null>(null);
let hostDialog = $state<{ action: HostDialog; name: string } | null>(null);
let dialogFailure = $state<Failure | null>(null);
let refused = $state<{ setting: HostSetting; text: string } | null>(null);
let answer = $state<{ host: string; text: string } | null>(null);
let actionFailure = $state<{ host: string; failure: Failure } | null>(null);
const frozen = $derived(!daemonOnline || write.busy !== null);
const hosts = $derived(board.value?.hosts ?? []);
const shown = $derived(hosts.find((host) => host.name === chosen) ?? hosts[0]);
const dialogHost = $derived(hosts.find((host) => host.name === hostDialog?.name));

function refusalOf(setting: HostSetting): string | undefined {
  return refused?.setting === setting ? refused.text : undefined;
}

function refuse(setting: HostSetting, text: string): false {
  refused = { setting, text };
  return false;
}

async function change(setting: HostSetting, action: () => Promise<Failure | null>): Promise<boolean> {
  refused = null;
  const written = await write.run(setting, action);
  return written || (write.failure === null ? false : refuse(setting, failureText(write.failure, t)));
}

function changePlacement(setting: "defaultHost" | "move", call: PluginCall) {
  if (board.value?.placement == null) {
    refuse(setting, t(`hosts.unwritable.${setting}`));
    return;
  }
  void change(setting, () => callFailure(call, language));
}

function changeLimit(host: HostRow, wanted: HostLimitChange): Promise<boolean> {
  return board.value?.keepsLimits
    ? change(wanted.limit, () => callFailure(hostLimitCall(host.name, wanted), language))
    : Promise.resolve(refuse(wanted.limit, t(`hosts.unwritable.${wanted.limit}`)));
}

function changeFullPolicy(loaded: HostBoard, policy: FullPolicy) {
  const remotes = remoteHostsOf(loaded.hosts);
  if (remotes.length === 0) {
    refuse("whenFull", t("hosts.policy.none"));
    return;
  }
  void change("whenFull", async () => {
    const failure = await setSharedFullPolicy(remotes, policy, language);
    if (failure !== null) {
      await board.reload();
    }
    return failure;
  });
}

function changeSessionCap(host: HostRow, typed: string): Promise<boolean> {
  const cap = parseSessionCap(typed);
  return cap === null
    ? Promise.resolve(refuse("sessions", t("hosts.cap.invalid")))
    : change("sessions", () => callFailure(setMaxSessionsCall(host.name, cap), language));
}

function changeToolMemory(host: HostRow, typed: string): Promise<boolean> {
  const bytes = parseTypedMemory(typed);
  return bytes === null
    ? Promise.resolve(refuse("toolMemory", t("hosts.toolMemory.invalid")))
    : changeLimit(host, { limit: "toolMemory", bytes });
}

async function settle(host: string, calls: readonly VerbCall[]): Promise<Failure | null> {
  answer = null;
  actionFailure = null;
  let text: string | null = null;
  await write.run("host", async () => {
    for (const call of calls) {
      const outcome = await sendCall(call, language);
      const failure = outcomeFailure(outcome);
      if (failure !== null) {
        return failure;
      }
      text = replyText(outcome);
    }
    return null;
  });
  if (write.failure === null && text) {
    answer = { host, text };
  }
  return write.failure;
}

async function settleNow(host: string, call: VerbCall) {
  const failure = await settle(host, [call]);
  actionFailure = failure === null ? null : { host, failure };
}

async function settleInDialog(host: string, calls: readonly VerbCall[]) {
  dialogFailure = await settle(host, calls);
  if (dialogFailure === null) {
    closeDialogs();
  }
}

function act(host: HostRow, action: HostAction) {
  if (action === "start") {
    void settleNow(host.name, hostStartCall(host.name));
  } else if (action === "check") {
    void settleNow(host.name, checkHostCall(host.name));
  } else {
    dialogFailure = null;
    hostDialog = { action, name: host.name };
  }
}

function openPageDialog(dialog: "add" | "terminal" | "rule") {
  dialogFailure = null;
  pageDialog = dialog;
}

function closeDialogs() {
  pageDialog = null;
  hostDialog = null;
}

async function adoptAdded(text: string | null) {
  closeDialogs();
  answer = text ? { host: t("hosts.title"), text } : null;
  await board.reload();
}

async function adoptMoved() {
  closeDialogs();
  await board.reload();
}
</script>

<SettingsPage title={t("hosts.title")} description={t("hosts.intro")} tight gapCss="var(--space-16)">
  {#snippet actions()}
    <Button variant="outline" size="sm" icon={SquareTerminal} iconSize={13} onclick={() => openPageDialog("terminal")}>{t("hosts.terminal.title")}</Button>
    <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} disabled={!daemonOnline} onclick={() => openPageDialog("add")}>{t("hosts.add.open")}</Button>
  {/snippet}
  <DaemonSection resource={board} loadingKey="hosts.loading" offlineKey="hosts.offline" staleKey="hosts.stale" lineSize="sm">
    {#snippet content(loaded)}
      <Stack gapCss="var(--space-22)">
        <Stack gapCss="var(--space-12)">
          <HostsTable hosts={loaded.hosts} shown={shown?.name ?? localHostName} {daemonOnline} {frozen} onaction={act} />
          {#each loaded.hosts.filter((host) => host.keyChanged) as host (host.name)}
            <Card>
              <Stack gapCss="var(--space-8)">
                <Text size="sm" tone="fg" weight={500}>{t("hosts.keyChangedTitle", { name: host.name })}</Text>
                <Text size="xs" tone="di">{t("hosts.keyChangedHint")}</Text>
                <Preformatted text={hostTrustCommands(host.name, t)} />
              </Stack>
            </Card>
          {/each}
          {#if actionFailure !== null}
            <Notice lead={`${actionFailure.host} : ${failureLead(actionFailure.failure, t)}`} detail={failureDetail(actionFailure.failure, t)} />
          {/if}
          {#if answer !== null}
            <Card>
              <Stack gapCss="var(--space-4)">
                <Text size="sm" tone="fg" weight={500} role="status">{answer.host}</Text>
                <Preformatted text={answer.text} />
              </Stack>
            </Card>
          {/if}
        </Stack>
        <SettingsSection title={t("hosts.choose")}>
          <HostPlacementCard
            board={loaded}
            {frozen}
            {refusalOf}
            ondefault={(host) => changePlacement("defaultHost", defaultHostCall(host))}
            onrule={() => openPageDialog("rule")}
            onfull={(policy) => changeFullPolicy(loaded, policy)}
            onmove={(policy) => changePlacement("move", movePolicyCall(policy))}
          />
        </SettingsSection>
        {#if shown !== undefined}
          <SettingsSection title={t("hosts.limits.title", { name: shown.name })}>
            {#snippet actions()}
              {#if loaded.hosts.length > 1}
                <Segmented wrap label={t("hosts.limits.host")} options={loaded.hosts.map(({ name }) => ({ value: name, label: name }))} value={shown.name} onselect={(name) => { refused = null; chosen = name; }} />
              {/if}
            {/snippet}
            {#key shown.name}
              <HostLimitsCard
                host={shown}
                {frozen}
                {refusalOf}
                onsessions={(typed) => changeSessionCap(shown, typed)}
                ontoolmemory={(typed) => changeToolMemory(shown, typed)}
                onlimit={(wanted) => void changeLimit(shown, wanted)}
              />
            {/key}
          </SettingsSection>
        {/if}
      </Stack>
    {/snippet}
  </DaemonSection>
</SettingsPage>

{#if pageDialog === "terminal"}
  <HostTerminalDialog onclose={closeDialogs} />
{:else if pageDialog === "add"}
  <HostAddDialog online={daemonOnline} onadded={adoptAdded} onclose={closeDialogs} />
{:else if pageDialog === "rule"}
  <HostRuleDialog
    projects={board.value?.projects.ok ? projectsWithoutHost(board.value.projects.value) : []}
    hosts={remoteHostsOf(hosts)}
    {frozen}
    failure={dialogFailure}
    onsubmit={(project, host) => void settleInDialog(project, [callOf(projectHostAdd, { project, host })])}
    onclose={closeDialogs}
  />
{:else if hostDialog !== null && dialogHost !== undefined}
  {@const host = dialogHost}
  {#if hostDialog.action === "accounts"}
    <HostAccountsDialog host={host.name} online={daemonOnline} onclose={closeDialogs} />
  {:else if hostDialog.action === "move"}
    <HostMoveDialog {host} online={daemonOnline} onmoved={adoptMoved} onclose={closeDialogs} />
  {:else if hostDialog.action === "share"}
    <HostShareDialog {host} {frozen} failure={dialogFailure} onsubmit={(calls) => void settleInDialog(host.name, calls)} onclose={closeDialogs} />
  {:else}
    {@const action = hostDialog.action}
    <HostConfirmDialog
      {action}
      host={host.name}
      {frozen}
      failure={dialogFailure}
      onconfirm={() => void settleInDialog(host.name, [action === "remove" ? hostRemoveCall(host.name) : hostProvisionCall(host.name)])}
      onclose={closeDialogs}
    />
  {/if}
{/if}
