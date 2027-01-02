<script lang="ts">
import { onDestroy, onMount, untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowUp,
  Button,
  FolderTree,
  GitPullRequest,
  Grid,
  Icon,
  IconButton,
  InlineField,
  Kbd,
  LoaderCircle,
  Notice,
  Pane,
  Paperclip,
  Pencil,
  PromptFrame,
  Spacer,
  Stack,
  Stage,
  Text,
  TextArea,
  UsersRound,
  useLayer,
} from "../lib/ui";
import { type AgentOption, defaultAgentNameOf } from "../model/agents";
import { Attachments } from "../model/attachments.svelte";
import { announcedBranchNaming, branchLoadDelay, branchProjectOf } from "../model/branchChoices";
import { type BranchDeleteNotice, removeBranch } from "../model/branchDelete";
import { launchShortcutOf, shortcutKeysOf } from "../model/commandShortcuts";
import { loadAgents, loadModels, loadSkills } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { issueNamedIn } from "../model/forge";
import type { GatewayCheck } from "../model/gateways";
import { loadHostAccounts } from "../model/hostAccounts";
import { isHostMissing } from "../model/hosts";
import { isLaunchKey } from "../model/launchKey";
import type { Listing } from "../model/listing";
import { type ModelOption, modelByKey, modelKey } from "../model/models";
import {
  approvalModeOf,
  approvalModes,
  canLaunch,
  chosenAccountOf,
  isCostCap,
  type NewBranch,
  projectsOf,
  type SessionDraft,
  type SessionForm,
  withProject,
  withStart,
} from "../model/newSession";
import { ProjectChoices } from "../model/projectChoices.svelte";
import { projectRowOf } from "../model/projects";
import { modeOptions } from "../model/sessionMode";
import { titleOf } from "../model/sessions";
import { offeredSkills, type SkillOption } from "../model/skills";
import { agoText } from "../model/time";
import type { Workspace } from "../model/workspace.svelte";
import { withoutRemote, worktreeNameOf } from "../model/worktrees";
import { callFailure, type VerbCall } from "../verbs/call";
import AgentPicker from "./AgentPicker.svelte";
import AttachedFiles from "./AttachedFiles.svelte";
import BranchPicker from "./BranchPicker.svelte";
import ChoicePicker from "./ChoicePicker.svelte";
import GatewayPicker from "./GatewayPicker.svelte";
import HostPicker from "./HostPicker.svelte";
import IssueCard from "./IssueCard.svelte";
import ModelPicker from "./ModelPicker.svelte";
import OptionNote from "./OptionNote.svelte";
import ProjectPicker from "./ProjectPicker.svelte";
import PromptPreview from "./PromptPreview.svelte";
import SkillCard from "./SkillCard.svelte";

interface Props {
  workspace: Workspace;
  onclose: () => void;
  onaddprovider: (form: SessionForm) => void;
  preset?: SessionForm;
}

let { workspace, onclose, onaddprovider, preset = {} }: Props = $props();

const { language, t } = useLocale();
const platform = globalThis.navigator?.platform ?? "";
const launchKeys = $derived(shortcutKeysOf(launchShortcutOf(platform), t));
const overlay = fixtureOverlay();
const seed: SessionForm = untrack(() => ({ ...overlay?.form, ...preset }));
const attachments = new Attachments();
const choices = new ProjectChoices(language);
let prompt = $state(seed.prompt ?? "");
let project = $state(seed.project ?? "");
let placedStart = $state("");
let base = $state(seed.base ?? "");
let branch = $state<NewBranch | null>(seed.branch ?? null);
let modelChoice = $state(seed.model == null ? "" : modelKey(seed.model));
let effort = $state(seed.model?.effort ?? "");
let accountChoice = $state(seed.account ?? "");
let approvals = $state<string>(seed.approvals ?? "ask");
let shared = $state(seed.shared ?? false);
let worktree = $state(seed.worktree ?? "");
let host = $state(seed.host ?? "");
let gateways = $state<string[]>(seed.gateways ?? []);
let gatewayChoices = $state<GatewayCheck[]>([]);
let skills = $state.raw<Listing<SkillOption> | null>(null);
let costCap = $state(seed.costCap ?? "");
let models = $state<ModelOption[]>([]);
let agents = $state<AgentOption[]>([]);
let agent = $derived(seed.agent || defaultAgentNameOf(agents));
let modelMenuOpen = $state(false);
let listingFailure = $state<Failure | null>(null);
let branchDeleteFailure = $state<BranchDeleteNotice | null>(null);
let launching = $state(false);
let closed = false;
let launchFailure = $state<Failure | null>(null);
let refusal = $state<string | null>(null);

const hostMissing = $derived(isHostMissing(host, workspace.hostRows));
const elsewhere = $derived(host !== "" && !hostMissing);
const hostAccounts = daemonResource(() => loadHostAccounts(language, host), {
  online: () => workspace.online && elsewhere,
  key: () => host,
});
const accounts = $derived(host === "" ? workspace.usageLimits : (hostAccounts.value ?? []));
const hostAccountsUnread = $derived(elsewhere && hostAccounts.reading === null);
const accountsNote = $derived.by(() => {
  if (hostAccountsUnread) {
    return t("newSession.hostAccountsLoading", { host });
  }
  if (!elsewhere) {
    return "";
  }
  if (hostAccounts.failure !== null) {
    return t("newSession.hostAccountsFailed", {
      host,
      detail: failureDetail(hostAccounts.failure, t),
    });
  }
  return accounts.length === 0 ? t("newSession.hostAccountsNone", { host }) : "";
});
const chosenModel = $derived(modelByKey(models, modelChoice));
const draft = $derived<SessionDraft>({
  prompt,
  project,
  base,
  branch,
  acceptsBranchName: announcedBranchNaming(choices.status, choices.sources?.list),
  agent,
  model:
    chosenModel === null
      ? null
      : {
          id: chosenModel.id,
          vendor: chosenModel.vendor,
          effort: chosenModel.efforts.includes(effort) ? effort : "",
        },
  account: chosenAccountOf(chosenModel?.vendor ?? "", accountChoice, accounts),
  approvals: approvalModeOf(approvals),
  costCap,
  shared,
  host,
  gateways,
  worktree,
});
const accountPending = $derived(hostAccountsUnread && accountChoice !== "");
const ready = $derived(workspace.online && canLaunch(draft) && !launching && !hostMissing && !accountPending);
const projectMissing = $derived(project.trim() === "");
const projects = $derived(
  projectsOf(workspace.sessions).map((name) => projectRowOf(name, workspace.projects)),
);
const branchProject = $derived(branchProjectOf(project));
const projectRow = $derived(projectRowOf(branchProject, workspace.projects));
const freshness = $derived.by(() => {
  const list = choices.sources?.list;
  if (list?.fetchedAt === undefined || (base !== "" && base !== list.default)) {
    return "";
  }
  return t("newSession.baseFresh", {
    base: withoutRemote(list.default, list),
    ago: agoText(list.fetchedAt, workspace.now, t),
  });
});
const notice = $derived(launchFailure ?? listingFailure ?? choices.failure);
const isolationOptions = $derived([
  {
    value: "worktree",
    label: t("newSession.isolation.worktree"),
    short: t("newSession.isolation.worktree"),
  },
  { value: "shared", label: t("newSession.isolation.shared"), short: t("newSession.isolation.shared") },
]);
onMount(() => {
  void loadChoices();
});

async function deleteBranch(call: VerbCall) {
  branchDeleteFailure = await removeBranch(
    call,
    (command) => callFailure(command, language),
    () => void choices.load(),
  );
}

$effect(() => {
  const name = branchProject;
  const delay = untrack(() => {
    choices.clear(name);
    return branchLoadDelay(
      name,
      projects.map((row) => row.name),
    );
  });
  if (name === "") {
    return;
  }
  const timer = setTimeout(() => {
    void choices.load();
  }, delay);
  return () => clearTimeout(timer);
});

function chooseProject(next: string) {
  const updated = withProject(draft, next);
  project = updated.project;
  base = updated.base;
  branch = updated.branch;
  worktree = updated.worktree;
  branchDeleteFailure = null;
}

function placeStart(start: string) {
  prompt = withStart(prompt, placedStart, start);
  placedStart = start;
}

function sessionTitle(name: string): string {
  const session = workspace.sessions.find((candidate) => candidate.name === name);
  return session === undefined ? name : titleOf(session);
}

async function loadChoices() {
  const [modelListing, agentListing, skillListing, gatewayReading] = await Promise.all([
    loadModels(language),
    loadAgents(language),
    loadSkills(language),
    workspace.health.readGatewayChecks(language),
  ]);
  if (gatewayReading.ok) {
    gatewayChoices = gatewayReading.value;
  }
  skills = skillListing.ok
    ? { ok: true, items: offeredSkills(skillListing.items) }
    : skillListing;
  if (modelListing.ok) {
    models = modelListing.items;
  } else {
    listingFailure = modelListing.failure;
  }
  if (agentListing.ok) {
    agents = agentListing.items;
  } else {
    listingFailure ??= agentListing.failure;
  }
}

async function launch() {
  if (!ready) {
    return;
  }
  launching = true;
  launchFailure = null;
  refusal = null;
  const sent = attachments.files;
  const outcome = await workspace.createSession(draft, sent);
  launching = false;
  if (outcome.kind === "created") {
    attachments.close(sent);
    onclose();
    return;
  }
  if (closed) {
    attachments.close();
    return;
  }
  if (outcome.kind === "refused") {
    refusal = detailOrNoDetail(outcome.reason, t);
  } else {
    launchFailure = outcome.failure;
  }
}

onDestroy(() => {
  closed = true;
  if (!launching) {
    attachments.close();
  }
});

function dismissOnEscape(): boolean {
  onclose();
  return true;
}

useLayer(undefined, { dismiss: dismissOnEscape });

function onPromptKeydown(event: KeyboardEvent) {
  if (isLaunchKey(event)) {
    event.preventDefault();
    void launch();
  }
}
</script>


<Pane label={t("newSession.title")}>
  {#snippet header()}
    <Text size="base" weight={500} tone="fg">{t("newSession.title")}</Text>
    <Spacer />
    <Stack direction="row" gap={1} align="center">
      <Stack direction="row" align="center" gapCss="var(--space-6)">
        {#each launchKeys as key}
          <Kbd>{key}</Kbd>
        {/each}
      </Stack>
      <Text size="xs" tone="di">{t("newSession.launchHint")}</Text>
    </Stack>
    <Stack direction="row" gap={1} align="center" paddingCss="0 0 0 var(--space-8)">
      <Kbd>{t("keys.escape")}</Kbd>
      <Text size="xs" tone="di">{t("newSession.closeHint")}</Text>
    </Stack>
  {/snippet}
  <Stage fid="new-session-stage" width={680} top={modelMenuOpen ? 118 : 150} gap={10}>
    <Stack direction="column" align="center" paddingCss="0 0 var(--space-10)">
      <Text as="p" size="heading" weight={500} tone="fg">{t("newSession.heading")}</Text>
    </Stack>
    <Stack direction="row" gap={2} align="center">
      <ProjectPicker bind:value={() => project, chooseProject} {projects} />
      {#if worktree === ""}
        <BranchPicker
          bind:value={base}
          bind:branch
          bind:shared
          sources={choices.sources}
          status={choices.status}
          proposal={issueNamedIn(prompt, choices.issues)}
          now={workspace.now}
          {sessionTitle}
          ondelete={(call) => void deleteBranch(call)}
          onreopen={() => {
            branchDeleteFailure = null;
          }}
        />
      {:else}
        <OptionNote glyph={FolderTree} label={t("newSession.resumeWorktree")} value={worktreeNameOf(worktree)} title={worktree} />
        <Button size="sm" variant="ghost" onclick={() => (worktree = "")}>{t("newSession.resumeGiveUp")}</Button>
      {/if}
      <Spacer />
      {#if freshness !== ""}
        <Text size="xs" tone="di">{freshness}</Text>
      {/if}
    </Stack>
    {#if branchDeleteFailure !== null}
      <Notice
        lead={t(branchDeleteFailure.lead)}
        detail={branchDeleteFailure.detail === "" ? t("daemon.noDetail") : branchDeleteFailure.detail}
      />
    {/if}
    <PromptFrame>
      {#snippet body()}
        <TextArea
          bind:value={prompt}
          label={t("newSession.heading")}
          placeholder={t("newSession.promptPlaceholder")}
          focusOnMount
          variant="composer"
          onkeydown={onPromptKeydown}
        >
          {#snippet resting()}
            <PromptPreview {prompt} issues={choices.issues} />
          {/snippet}
        </TextArea>
        <Stack direction="column" paddingCss="0 var(--space-14)">
          <AttachedFiles {attachments} disabled={launching} />
        </Stack>
      {/snippet}
      {#snippet foot()}
        <IconButton
          glyph={Paperclip}
          label={t("composer.attach")}
          disabled={launching || attachments.choosing}
          onclick={() => void attachments.choose()}
        />
        {#if agents.length > 0}
          <AgentPicker bind:value={agent} {agents} />
        {/if}
        <ModelPicker
          bind:value={modelChoice}
          bind:effort
          bind:account={accountChoice}
          bind:open={modelMenuOpen}
          {accounts}
          {accountsNote}
          {models}
          snapshot={workspace.health.snapshot}
          onaddprovider={() => onaddprovider(draft)}
        />
        <ChoicePicker bind:value={approvals} label={t("newSession.approvals")} options={modeOptions(approvalModes, t)} icon={Pencil} />
        <HostPicker bind:value={host} hosts={workspace.hostRows} />
      {/snippet}
      {#snippet end()}
        <InlineField
          bind:value={costCap}
          label={t("newSession.costCap")}
          shortLabel={t("newSession.costCapShort")}
          prefix="$"
          placeholder={t("newSession.costCapNone")}
        />
        {#if launching}
          <Icon glyph={LoaderCircle} tone="di" spin />
          <Text size="xs" tone="di">{t("newSession.creating")}</Text>
        {/if}
        <IconButton
          glyph={ArrowUp}
          label={projectMissing ? t("newSession.projectRequired") : t("newSession.submit")}
          variant="send"
          disabled={!ready}
          blocked={workspace.online ? undefined : t("daemon.awaitingLink")}
          onclick={() => void launch()}
        />
      {/snippet}
    </PromptFrame>
    <Stack direction="row" gap={0} align="center" wrap paddingCss={modelMenuOpen ? "var(--model-menu-room) 0 0" : "var(--space-14) 0 0"}>
      <GatewayPicker bind:value={gateways} gateways={gatewayChoices} />
      {#if worktree === ""}
        <ChoicePicker
          bind:value={() => (shared ? "shared" : "worktree"), (place) => { shared = place === "shared"; }}
          label={t("newSession.isolation")}
          options={isolationOptions}
          icon={FolderTree}
          showLabel
        />
      {/if}
      {#if projectRow.reviewer !== undefined}
        <OptionNote
          glyph={UsersRound}
          label={t("newSession.reviewer")}
          value={t("newSession.reviewerReads", { name: projectRow.reviewer })}
        />
      {/if}
      {#if projectRow.finish !== undefined}
        <OptionNote
          glyph={GitPullRequest}
          label={t("newSession.finish")}
          value={t(`newSession.finish.${projectRow.finish}`)}
        />
      {/if}
    </Stack>
    <Grid gap={3} pair={branchProject !== ""}>
      {#if branchProject !== ""}
        <IssueCard
          listing={choices.issueListing}
          project={branchProject}
          {workspace}
          onpick={({ title, number }) => {
            placeStart(t("newSession.issuePrompt", { title, number }));
          }}
        />
      {/if}
      <SkillCard
        listing={skills}
        onpick={(skill) => {
          placeStart(`/${skill.label} `);
        }}
      />
    </Grid>
    {#if !isCostCap(costCap)}
      <Text size="xs" tone="err">{t("newSession.costCapInvalid")}</Text>
    {/if}
    {#if refusal !== null}
      <Notice lead={t("newSession.notCreated")} detail={refusal} />
    {/if}
    {#if notice !== null}
      <Notice
        lead={failureLead(notice, t)}
        detail={failureDetail(notice, t)}
      />
    {/if}
  </Stage>
</Pane>
