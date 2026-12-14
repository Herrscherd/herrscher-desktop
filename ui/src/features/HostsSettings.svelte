<script lang="ts">
import { untrack } from "svelte";
import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Icon, IconButton, Laptop, Notice, Plus, Popover, Preformatted, Progress, Segmented, Select, type SelectGroup, Server, SquareTerminal, Stack, Stage, Text, TextField, Wrench } from "../lib/ui";
import { loadHostRows, loadSessionHosts, loadSessionRows } from "../model/creation";
import {
  allowAllProjectsArgv,
  allowProjectsArgv,
  checkHostArgv,
  cpuPercent,
  draftFingerprint,
  type FullPolicy,
  type HostDraft,
  type HostRow,
  type HostTone,
  hostAddArgv,
  hostAddCommand,
  hostDraftReady,
  hostProvisionArgv,
  hostRemoveArgv,
  hostStateLook,
  hostTable,
  hostTrustCommands,
  localHostName,
  memoryText,
  remoteHostsOf,
  sessionMoveArgv,
  sessionsLabel,
  sessionsOnHost,
  setMaxSessionsArgv,
  setWhenFullArgv,
  staleHostsKey,
} from "../model/hosts";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import { draftsFor, mustReseed } from "../model/policyDrafts";
import { failureOf } from "../model/reviewActions";
import type { Session } from "../model/sessions";
import { clockOfDay } from "../model/time";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const emptyDraft: HostDraft = { name: "", ssh: "", workspace: "", projects: "" };

const { language, t } = useLocale();
let listing = $state<Listing<HostRow> | null>(null);
let sessionHosts = $state<Listing<string> | null>(null);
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
let sessionRows = $state<Listing<Session> | null>(null);
let moveSessionName = $state("");
let moveHostName = $state("");
let moveFailure = $state<Failure | null>(null);
let seededHost: string | null = null;
let hostFailure = $state<Failure | null>(null);
let actionFailure = $state<Failure | null>(null);
let actionDone = $state<string | null>(null);
let busy = $state(false);
const startLoad = latestRequests();
const startSessions = latestRequests();
const startSessionRows = latestRequests();

const hosts = $derived(listing?.ok ? hostTable(listing.items) : []);
const remoteHosts = $derived(remoteHostsOf(hosts));
const selectedRemote = $derived(remoteHosts.find((host) => host.name === policyHost) ?? remoteHosts[0] ?? null);
const staleKey = $derived(staleHostsKey(daemonOnline, listing));
const shownKey = $derived(presented !== null && presentedFor === draftFingerprint(draft) ? presented : null);
const moveSessions = $derived(sessionRows?.ok ? sessionRows.items.filter((session) => session.status !== "archived") : []);
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host") },
  { key: "load", label: t("hosts.col.load"), width: "150px", hideWhenCompact: true },
  { key: "sessions", label: t("hosts.col.sessions"), width: "64px", align: "end", hideWhenCompact: true },
  { key: "actions", label: "", width: "56px", hideWhenCompact: true },
]);
const moveSessionGroups = $derived<SelectGroup[]>([
  { label: null, options: moveSessions.map((session) => ({ value: session.name, label: session.name })) },
]);
const policyGroups = $derived<SelectGroup[]>([
  { label: null, options: remoteHosts.map((host) => ({ value: host.name, label: host.name })) },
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
    applyLatest(startSessions, () => loadSessionHosts(language), (next) => {
      sessionHosts = next;
    }),
    applyLatest(startSessionRows, () => loadSessionRows(language), (next) => {
      sessionRows = next;
    }),
  ]);
}

async function run(argv: string[]): Promise<CommandOutcome> {
  busy = true;
  const outcome = await runCommand(argv, language);
  await load();
  busy = false;
  return outcome;
}

function replyText(outcome: CommandOutcome): string | null {
  return outcome.ok && outcome.reply.kind === "done" ? outcome.reply.text : null;
}

async function savePolicy() {
  if (selectedRemote === null) {
    return;
  }
  policyFailure = failureOf(await run(setWhenFullArgv(selectedRemote.name, policyValue)));
}

async function saveCap() {
  if (selectedRemote === null) {
    return;
  }
  capFailure = failureOf(await run(setMaxSessionsArgv(selectedRemote.name, capDraft)));
}

async function saveProjects() {
  if (selectedRemote === null) {
    return;
  }
  projectsFailure = failureOf(await run(allowProjectsArgv(selectedRemote.name, projectsDraft)));
}

async function allowEveryProject() {
  if (selectedRemote === null) {
    return;
  }
  projectsFailure = failureOf(await run(allowAllProjectsArgv(selectedRemote.name)));
}

async function moveSession() {
  if (moveSessionName === "" || moveHostName === "") {
    return;
  }
  const outcome = await run(sessionMoveArgv(moveSessionName, moveHostName));
  moveFailure = failureOf(outcome);
  actionDone = moveFailure === null ? replyText(outcome) : null;
}

async function checkSelected() {
  if (selectedRemote === null) {
    return;
  }
  hostFailure = failureOf(await run(checkHostArgv(selectedRemote.name)));
}

async function presentKey() {
  const fingerprint = draftFingerprint(draft);
  hostKey = "";
  const outcome = await run(hostAddArgv(draft, null));
  addFailure = failureOf(outcome);
  presented = addFailure === null ? replyText(outcome) : null;
  presentedFor = fingerprint;
}

async function registerHost() {
  const outcome = await run(hostAddArgv(draft, hostKey));
  addFailure = failureOf(outcome);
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

async function settleAction(argv: string[]) {
  closeMenu();
  const outcome = await run(argv);
  actionFailure = failureOf(outcome);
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
        <Button variant="ghost" size="sm" disabled={busy} onclick={() => settleAction(checkHostArgv(host.name))}>{t("hosts.action.check")}</Button>
        {#if confirmProvision === host.name}
          <Text size="xs" tone="di">{t("hosts.action.provisionHint")}</Text>
          <Button variant="primary" size="sm" disabled={busy} onclick={() => settleAction(hostProvisionArgv(host.name))}>{t("hosts.action.provisionConfirm")}</Button>
        {:else}
          <Button variant="ghost" size="sm" disabled={busy} onclick={() => { confirmProvision = host.name; }}>{t("hosts.action.provision")}</Button>
        {/if}
        {#if confirmRemove === host.name}
          <Text size="xs" tone="di">{t("hosts.action.removeHint")}</Text>
          <Button variant="danger" size="sm" disabled={busy} onclick={() => settleAction(hostRemoveArgv(host.name))}>{t("hosts.action.removeConfirm")}</Button>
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
          <Preformatted text={hostTrustCommands(host.name)} />
        {/if}
        {#if host.loadAt !== null}
          <Text size="xs" tone="di" numeric>{t("hosts.lastRead", { time: clockOfDay(host.loadAt, language) })}</Text>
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

<Stage width={840} gap={16}>
<Stack direction="column" gap={4} paddingCss="0 clamp(16px, 4vw, 40px)">
  <Stack direction="row" gap={4} align="start" wrap>
    <Stack grow basisCss="320px">
      <Stack direction="column" gap={1}>
        <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("hosts.title")}</Text>
        <Text size="md" tone="mu" width="min(560px, 100%)">{t("hosts.intro")}</Text>
      </Stack>
    </Stack>
    <Button variant="outline" size="sm" tight loose icon={SquareTerminal} iconSize={13} pressed={showTerminal} onclick={() => { showTerminal = !showTerminal; }}>{t("hosts.terminal.title")}</Button>
    <Button variant="primary" size="sm" tight loose icon={Plus} iconSize={13} pressed={adding} disabled={!daemonOnline} onclick={() => { adding = !adding; }}>{t("hosts.add.open")}</Button>
  </Stack>
  {#if showTerminal}
    <Card>
      <Stack direction="column" gap={2}>
        <Text weight={500}>{t("hosts.terminal.title")}</Text>
        <Text size="xs" tone="di">{t("hosts.terminal.hint")}</Text>
        <Preformatted text={hostAddCommand} />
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
          <Notice lead={t(`failure.${addFailure.code}`)} detail={addFailure.detail === "" ? t("daemon.noDetail") : addFailure.detail} />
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
  {#if listing === null}
    <Text tone="di">{daemonOnline ? t("hosts.loading") : t("hosts.offline")}</Text>
  {:else if !listing.ok}
    <Notice
      lead={t(`failure.${listing.failure.code}`)}
      detail={listing.failure.detail === "" ? t("daemon.noDetail") : listing.failure.detail}
    />
  {:else}
    <DataTable
      label={t("hosts.tableLabel")}
      {columns}
      rows={hosts}
      rowKey={(host) => host.name}
      head="plain"
      compactMaxWidth={640}
      rowHeight={56}
      {cell}
    />
    <Text as="h2" size="md" weight={500} tone="mu">{t("hosts.policy.heading")}</Text>
    <Stack direction="column" gap={6} paddingCss="10px 14px">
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
              <Select bind:value={policyHost} label={t("hosts.policy.host")} groups={policyGroups} disabled={busy} />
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
            {#if sessionCount(selectedRemote) !== null}
              <Text size="xs" tone="di" numeric>{t("hosts.cap.running", { count: sessionCount(selectedRemote) ?? 0, name: selectedRemote.name })}</Text>
            {/if}
          </Stack>
          <Stack direction="row" gap={3} align="end" wrap>
            <Stack direction="column" gap={1}>
              <Text weight={500} tone="fg">{t("hosts.cap.label")}</Text>
              <TextField bind:value={capDraft} label={t("hosts.cap.label")} placeholder="0" />
            </Stack>
            <Button variant="outline" size="sm" disabled={busy} onclick={saveCap}>{t("hosts.cap.save")}</Button>
          </Stack>
          {#if capFailure !== null}
            <Notice lead={t(`failure.${capFailure.code}`)} detail={capFailure.detail === "" ? t("daemon.noDetail") : capFailure.detail} />
          {/if}
        {/if}
        {#if policyFailure !== null}
          <Notice lead={t(`failure.${policyFailure.code}`)} detail={policyFailure.detail === "" ? t("daemon.noDetail") : policyFailure.detail} />
        {/if}
        {#if hostFailure !== null}
          <Notice lead={t(`failure.${hostFailure.code}`)} detail={hostFailure.detail === "" ? t("daemon.noDetail") : hostFailure.detail} />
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
            <Notice lead={t(`failure.${projectsFailure.code}`)} detail={projectsFailure.detail === "" ? t("daemon.noDetail") : projectsFailure.detail} />
          {/if}
        </Stack>
      </Card>
    {/if}
    {#if remoteHosts.length > 0 && moveSessions.length > 0}
      <Stack direction="column" gap={6} paddingCss="10px 14px">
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
            <Notice lead={t(`failure.${moveFailure.code}`)} detail={moveFailure.detail === "" ? t("daemon.noDetail") : moveFailure.detail} />
          {/if}
        </Stack>
      </Stack>
    {/if}
    {#if actionFailure !== null}
      <Notice lead={t(`failure.${actionFailure.code}`)} detail={actionFailure.detail === "" ? t("daemon.noDetail") : actionFailure.detail} />
    {/if}
    {#if actionDone !== null}
      <Preformatted text={actionDone} />
    {/if}
    {#if listing.items.length === 0}
      <Text size="xs" tone="di">{t("hosts.none")}</Text>
    {/if}
  {/if}
</Stack>
</Stage>
