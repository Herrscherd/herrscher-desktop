<script lang="ts">
import { untrack } from "svelte";
import { type CommandOutcome, type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Icon, IconButton, Laptop, Notice, Plus, Popover, Preformatted, Progress, Segmented, Select, type SelectGroup, Server, SquareTerminal, Stack, Text, TextField, Wrench } from "../lib/ui";
import { whileBusy } from "../model/busy";
import { loadHostRows, loadSessionRows, sessionHostsOf } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import {
  allowAllProjectsCall,
  allowProjectsCall,
  checkHostCall,
  cpuPercent,
  draftFingerprint,
  type FullPolicy,
  type HostDraft,
  type HostRow,
  type HostTone,
  hostAddCall,
  hostAddCommand,
  hostDraftReady,
  hostProvisionCall,
  hostRemoveCall,
  hostStateLook,
  hostTable,
  hostTrustCommands,
  localHostName,
  memoryText,
  remoteHostsOf,
  sessionMoveCall,
  sessionsLabel,
  sessionsOnHost,
  setMaxSessionsCall,
  setWhenFullCall,
  staleHostsKey,
} from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import { draftsFor, mustReseed } from "../model/policyDrafts";
import { type SessionListing, skippedNoticeOf } from "../model/sessions";
import { sendCall, type VerbCall } from "../verbs/call";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const emptyDraft: HostDraft = { name: "", ssh: "", workspace: "", projects: "" };

const { language, t } = useLocale();
let listing = $state<Listing<HostRow> | null>(null);
let showTerminal = $state(false);
let adding = $state(false);
let draft = $state<HostDraft>({ ...emptyDraft });
let presented = $state<string | null>(null);
let presentedFor = $state<string | null>(null);
let confirmProvision = $state<string | null>(null);
let hostKey = $state("");
let addFailure = $state<Failure | null>(null);
let menuHost = $state<string | null>(null);
let confirmRemove = $state<string | null>(null);
let policyHost = $state("");
let policyValue = $state<FullPolicy>("refuse");
let policyFailure = $state<Failure | null>(null);
let capDraft = $state("0");
let capFailure = $state<Failure | null>(null);
let projectsDraft = $state("");
let projectsFailure = $state<Failure | null>(null);
let sessionRows = $state<Reading<SessionListing> | null>(null);
let moveSessionName = $state("");
let moveHostName = $state("");
let moveFailure = $state<Failure | null>(null);
let seededHost: string | null = null;
let hostFailure = $state<Failure | null>(null);
let actionFailure = $state<Failure | null>(null);
let actionDone = $state<string | null>(null);
let busy = $state(false);
const startLoad = latestRequests();
const startSessionRows = latestRequests();

const hosts = $derived(listing?.ok ? hostTable(listing.items) : []);
const sessionHosts = $derived(sessionRows === null ? null : sessionHostsOf(sessionRows));
const remoteHosts = $derived(remoteHostsOf(hosts));
const selectedRemote = $derived(remoteHosts.find((host) => host.name === policyHost) ?? remoteHosts[0] ?? null);
const staleKey = $derived(staleHostsKey(daemonOnline, listing));
const shownKey = $derived(presented !== null && presentedFor === draftFingerprint(draft) ? presented : null);
const moveSessions = $derived(sessionRows?.ok ? sessionRows.value.sessions.filter((session) => session.status !== "archived") : []);
const skippedNotice = $derived(skippedNoticeOf(sessionRows?.ok ? sessionRows.value.skipped : 0));
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host") },
  { key: "load", label: t("hosts.col.load"), width: "var(--size-162)", hideWhenCompact: true },
  { key: "sessions", label: t("hosts.col.sessions"), width: "var(--size-118)", hideWhenCompact: true },
  { key: "actions", label: "", width: "var(--space-56)", hideWhenCompact: true },
]);
const moveSessionGroups = $derived<SelectGroup[]>([
  { label: null, options: moveSessions.map((session) => ({ value: session.name, label: session.name })) },
]);
const moveHostGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: hosts.map((host) => ({ value: host.name, label: host.local ? t("hosts.local") : host.name })),
  },
]);
const policyOptions = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "wait", label: t("hosts.policy.wait") },
      { value: "refuse", label: t("hosts.policy.refuse") },
    ],
  },
]);

const chipTones: Record<HostTone, "neutral" | "ok" | "err"> = {
  ok: "ok",
  err: "err",
  di: "neutral",
  fg: "neutral",
};

function sessionCount(host: HostRow): number | null {
  return sessionHosts?.ok ? sessionsOnHost(host, sessionHosts.items) : null;
}

const capOptions = $derived(remoteHosts.map((host) => ({ value: host.name, label: host.name })));

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

$effect(() => {
  if (!remoteHosts.some((host) => host.name === policyHost)) {
    policyHost = remoteHosts[0]?.name ?? "";
  }
});

$effect(() => {
  if (!moveSessions.some((session) => session.name === moveSessionName)) {
    moveSessionName = moveSessions[0]?.name ?? "";
  }
});

$effect(() => {
  if (!hosts.some((host) => host.name === moveHostName)) {
    moveHostName = remoteHosts[0]?.name ?? localHostName;
  }
});

$effect(() => {
  const host = selectedRemote;
  untrack(() => {
    if (mustReseed(seededHost, host)) {
      seededHost = host?.name ?? null;
      const drafts = draftsFor(host);
      policyValue = drafts.policy;
      capDraft = drafts.cap;
      projectsDraft = drafts.projects;
    }
  });
});

async function load() {
  await Promise.all([
    applyLatest(startLoad, () => loadHostRows(language), (next) => {
      listing = next;
    }),
    applyLatest(startSessionRows, () => loadSessionRows(language), (next) => {
      sessionRows = next;
    }),
  ]);
}

function run(call: VerbCall): Promise<CommandOutcome> {
  return whileBusy(
    (value) => {
      busy = value;
    },
    async () => {
      const outcome = await sendCall(call, language);
      await load();
      return outcome;
    },
  );
}

function replyText(outcome: CommandOutcome): string | null {
  return outcome.ok && outcome.reply.kind === "done" ? outcome.reply.text : null;
}

async function savePolicy() {
  if (selectedRemote === null) {
    return;
  }
  policyFailure = outcomeFailure(await run(setWhenFullCall(selectedRemote.name, policyValue)));
}

async function saveCap() {
  if (selectedRemote === null) {
    return;
  }
  capFailure = outcomeFailure(await run(setMaxSessionsCall(selectedRemote.name, capDraft)));
}

async function saveProjects() {
  if (selectedRemote === null) {
    return;
  }
  projectsFailure = outcomeFailure(await run(allowProjectsCall(selectedRemote.name, projectsDraft)));
}

async function allowEveryProject() {
  if (selectedRemote === null) {
    return;
  }
  projectsFailure = outcomeFailure(await run(allowAllProjectsCall(selectedRemote.name)));
}

async function moveSession() {
  if (moveSessionName === "" || moveHostName === "") {
    return;
  }
  const outcome = await run(sessionMoveCall(moveSessionName, moveHostName));
  moveFailure = outcomeFailure(outcome);
  actionDone = moveFailure === null ? replyText(outcome) : null;
}

async function checkSelected() {
  if (selectedRemote === null) {
    return;
  }
  hostFailure = outcomeFailure(await run(checkHostCall(selectedRemote.name)));
}

async function presentKey() {
  const fingerprint = draftFingerprint(draft);
  hostKey = "";
  const outcome = await run(hostAddCall(draft, null));
  addFailure = outcomeFailure(outcome);
  presented = addFailure === null ? replyText(outcome) : null;
  presentedFor = fingerprint;
}

async function registerHost() {
  const outcome = await run(hostAddCall(draft, hostKey));
  addFailure = outcomeFailure(outcome);
  if (addFailure === null) {
    actionDone = replyText(outcome);
    closeAdd();
  }
}

function closeAdd() {
  adding = false;
  draft = { ...emptyDraft };
  presented = null;
  presentedFor = null;
  hostKey = "";
  addFailure = null;
}

function toggleMenu(name: string) {
  confirmRemove = null;
  confirmProvision = null;
  menuHost = menuHost === name ? null : name;
}

function closeMenu() {
  menuHost = null;
  confirmRemove = null;
  confirmProvision = null;
}

async function settleAction(call: VerbCall) {
  closeMenu();
  const outcome = await run(call);
  actionFailure = outcomeFailure(outcome);
  actionDone = actionFailure === null ? replyText(outcome) : null;
}
</script>

{#snippet sessionsCell(host: HostRow)}
  {#if sessionCount(host) === null}
    <Text size="xs" tone="di">{t("hosts.noLoad")}</Text>
  {:else}
    <Text size="sm" tone="mu" numeric width="64px">{sessionsLabel(host, sessionCount(host) ?? 0)}</Text>
  {/if}
{/snippet}

{#snippet actionsCell(host: HostRow)}
  {#if !host.local}
    <Popover open={menuHost === host.name} label={t("hosts.actions.label", { name: host.name })} width={260} onclose={closeMenu}>
      {#snippet trigger()}
        <IconButton glyph={Wrench} label={t("hosts.actions.label", { name: host.name })} size="sm" expanded={menuHost === host.name} onclick={() => toggleMenu(host.name)} />
      {/snippet}
      <Stack direction="column" gap={2}>
        <Button variant="ghost" size="sm" disabled={busy} onclick={() => settleAction(checkHostCall(host.name))}>{t("hosts.action.check")}</Button>
        {#if confirmProvision === host.name}
          <Text size="xs" tone="di">{t("hosts.action.provisionHint")}</Text>
          <Button variant="primary" size="sm" disabled={busy} onclick={() => settleAction(hostProvisionCall(host.name))}>{t("hosts.action.provisionConfirm")}</Button>
        {:else}
          <Button variant="ghost" size="sm" disabled={busy} onclick={() => { confirmProvision = host.name; }}>{t("hosts.action.provision")}</Button>
        {/if}
        {#if confirmRemove === host.name}
          <Text size="xs" tone="di">{t("hosts.action.removeHint")}</Text>
          <Button variant="danger" size="sm" disabled={busy} onclick={() => settleAction(hostRemoveCall(host.name))}>{t("hosts.action.removeConfirm")}</Button>
        {:else}
          <Button variant="ghost" size="sm" disabled={busy} onclick={() => { confirmRemove = host.name; }}>{t("hosts.action.remove")}</Button>
        {/if}
      </Stack>
    </Popover>
  {/if}
{/snippet}

{#snippet cell(host: HostRow, key: string, compact: boolean)}
  {#if key === "host"}
    <Stack direction="row" gap={3} align="center">
      <Icon glyph={host.local ? Laptop : Server} size={15} tone="mu" />
      <Stack direction="column" gap={1} grow>
        <Stack direction="row" gap={2} align="center" wrap>
          <Text tone="fg" weight={500}>{host.name}</Text>
          <Chip tone={chipTones[hostStateLook(host, daemonOnline).tone]}>{t(hostStateLook(host, daemonOnline).key)}</Chip>
          {#if host.local}
            <Chip>{t("hosts.local")}</Chip>
          {/if}
        </Stack>
        {#if !host.local}
          <Text size="xs" tone="di" mono truncate>{host.ssh}</Text>
        {/if}
        {#if host.keyChanged}
          <Text size="xs" tone="di">{t("hosts.keyChangedHint")}</Text>
          <Preformatted text={hostTrustCommands(host.name, t)} />
        {/if}
        {#if compact}
          <Stack direction="row" gap={2} align="center">
            {@render sessionsCell(host)}
            {@render actionsCell(host)}
          </Stack>
        {/if}
      </Stack>
    </Stack>
  {:else if key === "sessions"}
    {@render sessionsCell(host)}
  {:else if key === "actions"}
    {@render actionsCell(host)}
  {:else if cpuPercent(host) === null}
    <Text size="xs" tone="di">{t("hosts.noLoad")}</Text>
  {:else}
    <Stack direction="row" gap={2} align="center">
      <Progress value={(cpuPercent(host) ?? 0) / 100} label={t("hosts.col.load")} width={32} fill="mu" decorative />
      <Stack direction="column" gap={1}>
        <Text size="xs" tone="mu" numeric wrap="nowrap">{t("hosts.load1", { percent: cpuPercent(host) ?? 0 })}</Text>
        {#if host.cores !== null}
          <Text size="xs" tone="di" numeric wrap="nowrap">{t("hosts.cores", { count: host.cores })}</Text>
        {/if}
        {#if memoryText(host, language) !== null}
          <Text size="xs" tone="di" numeric wrap="nowrap">{memoryText(host, language)}</Text>
        {/if}
      </Stack>
    </Stack>
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={4} align="start" wrap>
    <Stack grow basisCss="var(--size-320)">
      <Stack direction="column" gap={1}>
        <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("hosts.title")}</Text>
        <Text size="md" tone="mu" width="min(560px, 100%)">{t("hosts.intro")}</Text>
      </Stack>
    </Stack>
    <Button variant="outline" size="sm" loose icon={SquareTerminal} iconSize={13} pressed={showTerminal} onclick={() => { showTerminal = !showTerminal; }}>{t("hosts.terminal.title")}</Button>
    <Button variant="primary" size="sm" loose icon={Plus} iconSize={13} pressed={adding} disabled={!daemonOnline} onclick={() => { adding = !adding; }}>{t("hosts.add.open")}</Button>
  </Stack>
  {#if showTerminal}
    <Card>
      <Stack direction="column" gap={2}>
        <Text weight={500}>{t("hosts.terminal.title")}</Text>
        <Text size="xs" tone="di">{t("hosts.terminal.hint")}</Text>
        <Preformatted text={hostAddCommand(t)} />
      </Stack>
    </Card>
  {/if}
  {#if adding}
    <Card>
      <Stack direction="column" gap={3}>
        <Stack direction="column" gap={1}>
          <Text weight={600}>{t("hosts.add.title")}</Text>
          <Text size="xs" tone="di">{t("hosts.add.intro")}</Text>
        </Stack>
        <Stack direction="row" gap={3} align="end" wrap>
          <Stack direction="column" gap={1}>
            <Text size="xs" tone="di">{t("hosts.add.name")}</Text>
            <TextField bind:value={draft.name} label={t("hosts.add.name")} placeholder={t("hosts.add.namePlaceholder")} />
          </Stack>
          <Stack direction="column" gap={1}>
            <Text size="xs" tone="di">{t("hosts.add.ssh")}</Text>
            <TextField bind:value={draft.ssh} label={t("hosts.add.ssh")} placeholder={t("hosts.add.sshPlaceholder")} />
          </Stack>
          <Stack direction="column" gap={1}>
            <Text size="xs" tone="di">{t("hosts.add.workspace")}</Text>
            <TextField bind:value={draft.workspace} label={t("hosts.add.workspace")} placeholder={t("hosts.add.workspacePlaceholder")} />
          </Stack>
          <Stack direction="column" gap={1}>
            <Text size="xs" tone="di">{t("hosts.add.projects")}</Text>
            <TextField bind:value={draft.projects} label={t("hosts.add.projects")} placeholder={t("hosts.add.projectsPlaceholder")} />
          </Stack>
        </Stack>
        {#if shownKey !== null}
          <Preformatted text={shownKey} />
          <Stack direction="column" gap={1}>
            <Text size="xs" tone="di">{t("hosts.add.key")}</Text>
            <TextField bind:value={hostKey} label={t("hosts.add.key")} placeholder={t("hosts.add.keyPlaceholder")} />
          </Stack>
        {/if}
        {#if addFailure !== null}
          <Notice lead={failureLead(addFailure, t)} detail={failureDetail(addFailure, t)} />
        {/if}
        <Stack direction="row" gap={2} align="center">
          {#if shownKey === null}
            <Button variant="outline" size="sm" disabled={busy || !hostDraftReady(draft)} onclick={presentKey}>{t("hosts.add.check")}</Button>
          {:else}
            <Button variant="primary" size="sm" disabled={busy || hostKey.trim() === ""} onclick={registerHost}>{t("hosts.add.register")}</Button>
          {/if}
          <Button variant="ghost" size="sm" onclick={closeAdd}>{t("hosts.add.cancel")}</Button>
        </Stack>
      </Stack>
    </Card>
  {/if}
  {#if staleKey !== null}
    <Notice lead={t(staleKey)} />
  {/if}
  {#if skippedNotice !== null}
    <Notice lead={t(skippedNotice.key, skippedNotice.params)} />
  {/if}
  {#if listing === null}
    <Text tone="di">{daemonOnline ? t("hosts.loading") : t("hosts.offline")}</Text>
  {:else if !listing.ok}
    <Notice
      lead={failureLead(listing.failure, t)}
      detail={failureDetail(listing.failure, t)}
    />
  {:else}
    <DataTable
      label={t("hosts.tableLabel")}
      {columns}
      rows={hosts}
      rowKey={(host) => host.name}
      headerVariant="label"
      firstPadLeft="40px"
      compactMaxWidth={640}
      rowHeight={56}
      {cell}
    />
    <Text as="h2" size="md" weight={500} tone="mu">{t("hosts.policy.heading")}</Text>
    <Stack direction="column" gap={6} paddingCss="var(--space-10) var(--space-14)">
      <Stack direction="column" gap={3}>
        <Stack direction="row" gap={6} align="center" wrap>
          <Stack direction="column" gap={1} grow>
            <Text weight={500} tone="fg">{t("hosts.policy.title")}</Text>
            <Text size="sm" tone="di">{t("hosts.policy.intro")}</Text>
          </Stack>
          {#if selectedRemote === null}
            <Text size="xs" tone="di">{t("hosts.policy.none")}</Text>
          {:else}
            <Stack direction="row" gap={3} align="end" wrap>
              <Select bind:value={policyValue} label={t("hosts.policy.title")} groups={policyOptions} disabled={busy} />
              <Button variant="outline" size="sm" disabled={busy} onclick={savePolicy}>{t("hosts.policy.save")}</Button>
              <Button variant="outline" size="sm" disabled={busy} onclick={checkSelected}>{t("hosts.policy.check")}</Button>
            </Stack>
          {/if}
        </Stack>
        {#if selectedRemote !== null}
          <Stack direction="column" gap={2}>
            <Text size="sm" tone="mu">{t("hosts.cap.heading")}</Text>
            <Segmented label={t("hosts.cap.heading")} options={capOptions} value={policyHost} onselect={(name) => { policyHost = name; }} />
          </Stack>
          <Stack direction="row" gap={6} align="center" wrap>
            <Stack direction="column" gap={1} grow>
              <Text weight={500} tone="fg">{t("hosts.cap.label")}</Text>
              {#if sessionCount(selectedRemote) !== null}
                <Text size="sm" tone="di" numeric>{t("hosts.cap.running", { count: sessionCount(selectedRemote) ?? 0, name: selectedRemote.name })}</Text>
              {/if}
            </Stack>
            <Stack direction="row" gap={3} align="center">
              <TextField bind:value={capDraft} label={t("hosts.cap.label")} placeholder="0" />
              <Button variant="outline" size="sm" disabled={busy} onclick={saveCap}>{t("hosts.cap.save")}</Button>
            </Stack>
          </Stack>
          {#if capFailure !== null}
            <Notice lead={failureLead(capFailure, t)} detail={failureDetail(capFailure, t)} />
          {/if}
        {/if}
        {#if policyFailure !== null}
          <Notice lead={failureLead(policyFailure, t)} detail={failureDetail(policyFailure, t)} />
        {/if}
        {#if hostFailure !== null}
          <Notice lead={failureLead(hostFailure, t)} detail={failureDetail(hostFailure, t)} />
        {/if}
      </Stack>
    </Stack>
    {#if selectedRemote !== null}
      <Card>
        <Stack direction="column" gap={3}>
          <Stack direction="column" gap={1}>
            <Text weight={500}>{t("hosts.projects.title")}</Text>
            <Text size="sm" tone="mu">{t("hosts.projects.intro")}</Text>
          </Stack>
          {#if selectedRemote.allProjects}
            <Text size="xs" tone="di">{t("hosts.projects.allowed")}</Text>
          {/if}
          <Stack direction="row" gap={3} align="end" wrap>
            <Stack direction="column" gap={1}>
              <Text size="xs" tone="di">{t("hosts.add.projects")}</Text>
              <TextField bind:value={projectsDraft} label={t("hosts.add.projects")} placeholder={t("hosts.add.projectsPlaceholder")} />
            </Stack>
            <Button variant="outline" size="sm" disabled={busy} onclick={saveProjects}>{t("hosts.projects.save")}</Button>
            <Button variant="outline" size="sm" disabled={busy} onclick={allowEveryProject}>{t("hosts.projects.all")}</Button>
          </Stack>
          {#if projectsFailure !== null}
            <Notice lead={failureLead(projectsFailure, t)} detail={failureDetail(projectsFailure, t)} />
          {/if}
        </Stack>
      </Card>
    {/if}
    {#if remoteHosts.length > 0 && moveSessions.length > 0}
      <Stack direction="column" gap={6} paddingCss="var(--space-10) var(--space-14)">
        <Stack direction="column" gap={3}>
          <Stack direction="row" gap={6} align="center" wrap>
            <Stack direction="column" gap={1} grow>
              <Text weight={500} tone="fg">{t("hosts.move.title")}</Text>
              <Text size="sm" tone="di">{t("hosts.move.intro")}</Text>
            </Stack>
            <Stack direction="row" gap={3} align="end" wrap>
              <Select bind:value={moveSessionName} label={t("hosts.move.session")} groups={moveSessionGroups} disabled={busy} />
              <Select bind:value={moveHostName} label={t("hosts.move.host")} groups={moveHostGroups} disabled={busy} />
              <Button variant="outline" size="sm" disabled={busy || moveHostName === ""} onclick={moveSession}>{t("hosts.move.save")}</Button>
            </Stack>
          </Stack>
          {#if moveFailure !== null}
            <Notice lead={failureLead(moveFailure, t)} detail={failureDetail(moveFailure, t)} />
          {/if}
        </Stack>
      </Stack>
    {/if}
    {#if actionFailure !== null}
      <Notice lead={failureLead(actionFailure, t)} detail={failureDetail(actionFailure, t)} />
    {/if}
    {#if actionDone !== null}
      <Preformatted text={actionDone} />
    {/if}
    {#if listing.items.length === 0}
      <Text size="xs" tone="di">{t("hosts.none")}</Text>
    {/if}
  {/if}
</Stack>
