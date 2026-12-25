<script lang="ts">
import { onMount, type Snippet, untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowUp,
  Button,
  Card,
  FolderTree,
  Icon,
  IconButton,
  Kbd,
  LoaderCircle,
  Notice,
  Pane,
  Pencil,
  PromptFrame,
  Spacer,
  Stack,
  Stage,
  Text,
  TextArea,
  TextField,
  useLayer,
} from "../lib/ui";
import type { AgentOption } from "../model/agents";
import {
  branchChoicesLoader,
  branchPickerStatus,
  branchProjectOf,
} from "../model/branchChoices";
import { type BranchDeleteNotice, removeBranch } from "../model/branchDelete";
import { launchShortcutOf, shortcutKeysOf } from "../model/commandShortcuts";
import { loadAgents, loadBranches, loadModels, loadSkills } from "../model/creation";
import { detailOrNoDetail, failureDetail, failureLead } from "../model/failure";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { GatewayCheck } from "../model/gateways";
import { isHostMissing } from "../model/hosts";
import { isLaunchKey } from "../model/launchKey";
import type { Reading } from "../model/listing";
import { type ModelOption, modelByKey } from "../model/models";
import {
  approvalModeOf,
  approvalModes,
  canLaunch,
  chosenAccountOf,
  isCostCap,
  projectsOf,
  type SessionDraft,
  withProject,
} from "../model/newSession";
import { projectMarkOf } from "../model/projects";
import { offeredSkills, type SkillOption } from "../model/skills";
import type { Workspace } from "../model/workspace.svelte";
import type { BranchList } from "../model/worktrees";
import { callFailure, type VerbCall } from "../verbs/call";
import AgentPicker from "./AgentPicker.svelte";
import BranchPicker from "./BranchPicker.svelte";
import ChoicePicker from "./ChoicePicker.svelte";
import GatewayPicker from "./GatewayPicker.svelte";
import HostPicker from "./HostPicker.svelte";
import ModelPicker from "./ModelPicker.svelte";
import ProjectPicker from "./ProjectPicker.svelte";

interface Props {
  workspace: Workspace;
  onclose: () => void;
  presetAgent?: string;
  presetPrompt?: string;
  side?: Snippet | undefined;
}

let { workspace, onclose, presetAgent = "", presetPrompt = "", side }: Props = $props();

const { language, t } = useLocale();
const platform = globalThis.navigator?.platform ?? "";
const launchKeys = $derived(shortcutKeysOf(launchShortcutOf(platform), t));
let prompt = $state(untrack(() => presetPrompt));
let project = $state(fixtureOverlay()?.project ?? "");
let base = $state("");
let agent = $derived(presetAgent);
let modelChoice = $state("");
let effort = $state("");
let accountChoice = $state("");
let approvals = $state("ask");
let isolation = $state("worktree");
let host = $state("");
let gateways = $state<string[]>([]);
let gatewayChoices = $state<GatewayCheck[]>([]);
let skills = $state<SkillOption[]>([]);
let costCap = $state("");
let models = $state<ModelOption[]>([]);
let agents = $state<AgentOption[]>([]);
const branchDebounceMs = 300;
let branches = $state<Reading<BranchList> | null>(null);
let listingFailure = $state<Failure | null>(null);
let branchDeleteFailure = $state<BranchDeleteNotice | null>(null);
let launching = $state(false);
let launchFailure = $state<Failure | null>(null);
let refusal = $state<string | null>(null);

const chosenModel = $derived(modelByKey(models, modelChoice));
const draft = $derived<SessionDraft>({
  prompt,
  project,
  base,
  agent,
  model:
    chosenModel === null
      ? null
      : {
          id: chosenModel.id,
          vendor: chosenModel.vendor,
          effort: chosenModel.efforts.includes(effort) ? effort : "",
        },
  account: chosenAccountOf(chosenModel?.vendor ?? "", accountChoice, workspace.usageLimits),
  approvals: approvalModeOf(approvals),
  costCap,
  shared: isolation === "shared",
  host,
  gateways,
});
const hostMissing = $derived(isHostMissing(host, workspace.hostRows));
const ready = $derived(canLaunch(draft) && !launching && !hostMissing);
const projectMissing = $derived(project.trim() === "");
const projects = $derived(
  projectsOf(workspace.sessions).map((name) => projectMarkOf(name, workspace.projects)),
);
const branchProject = $derived(branchProjectOf(project));
const branchList = $derived(branches?.ok ? branches.value : null);
const branchStatus = $derived(branchPickerStatus(branchProject, branches));
const notice = $derived(launchFailure ?? listingFailure);
const isolationOptions = $derived([
  {
    value: "worktree",
    label: t("newSession.isolation.worktree"),
    short: t("newSession.isolation.worktree"),
  },
  { value: "shared", label: t("newSession.isolation.shared"), short: t("newSession.isolation.shared") },
]);
const approvalOptions = $derived(
  approvalModes.map((mode) => {
    const label = t(`newSession.approval.${mode}`);
    return {
      value: mode,
      label,
      short: mode === "accept-edits" ? t("newSession.approval.short.accept-edits") : label,
    };
  }),
);

onMount(() => {
  void loadChoices();
});

async function deleteBranch(call: VerbCall) {
  branchDeleteFailure = await removeBranch(
    call,
    (command) => callFailure(command, language),
    () => void branchLoader.request(branchProject),
  );
}

const branchLoader = branchChoicesLoader(
  (name) => loadBranches(language, name),
  (next) => {
    branches = next;
  },
);

$effect(() => {
  const name = branchProject;
  untrack(() => {
    branchLoader.clear();
  });
  if (name === "") {
    return;
  }
  const timer = setTimeout(() => {
    untrack(() => {
      void branchLoader.request(name);
    });
  }, branchDebounceMs);
  return () => clearTimeout(timer);
});

function chooseProject(next: string) {
  const updated = withProject(draft, next);
  project = updated.project;
  base = updated.base;
  branchDeleteFailure = null;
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
  if (skillListing.ok) {
    skills = offeredSkills(skillListing.items);
  }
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
  const outcome = await workspace.createSession(draft);
  launching = false;
  if (outcome.kind === "created") {
    onclose();
  } else if (outcome.kind === "refused") {
    refusal = detailOrNoDetail(outcome.reason, t);
  } else {
    launchFailure = outcome.failure;
  }
}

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


<Pane label={t("newSession.title")} {side}>
  {#snippet header()}
    <Text size="base" weight={500} tone="fg">{t("newSession.title")}</Text>
    <Spacer />
    <Stack direction="row" gap={1} align="center">
      {#each launchKeys as key}
        <Kbd>{key}</Kbd>
      {/each}
      <Text size="xs" tone="di">{t("newSession.launchHint")}</Text>
    </Stack>
    <Stack direction="row" gap={1} align="center">
      <Kbd>{t("keys.escape")}</Kbd>
      <Text size="xs" tone="di">{t("newSession.closeHint")}</Text>
    </Stack>
  {/snippet}
  <Stage fid="new-session-stage" width={680} top={150} gap={10}>
    <Stack direction="column" gap={5}>
      <Text as="p" size="heading" weight={500} tone="fg">{t("newSession.heading")}</Text>
      <Stack direction="row" gap={2} align="start">
        <ProjectPicker bind:value={() => project, chooseProject} {projects} />
        <BranchPicker
          bind:value={base}
          branches={branchList}
          status={branchStatus}
          shared={draft.shared}
          now={workspace.now}
          ondelete={(call) => void deleteBranch(call)}
          onreopen={() => {
            branchDeleteFailure = null;
          }}
        />
        {#if branchDeleteFailure !== null}
          <Notice
            lead={t(branchDeleteFailure.lead)}
            detail={branchDeleteFailure.detail === "" ? t("daemon.noDetail") : branchDeleteFailure.detail}
          />
        {/if}
      </Stack>
    </Stack>
    <Stack direction="column" gap={6}>
      <PromptFrame>
        {#snippet body()}
          <TextArea
            bind:value={prompt}
            label={t("newSession.heading")}
            placeholder={t("newSession.promptPlaceholder")}
            focusOnMount
            variant="composer"
            onkeydown={onPromptKeydown}
          />
        {/snippet}
        {#snippet foot()}
          <Spacer width={28} />
          <AgentPicker bind:value={agent} {agents} />
          <ModelPicker
            bind:value={modelChoice}
            bind:effort
            bind:account={accountChoice}
            accounts={workspace.usageLimits}
            {models}
          />
          <ChoicePicker bind:value={approvals} label={t("newSession.approvals")} options={approvalOptions} icon={Pencil} />
          <HostPicker bind:value={host} hosts={workspace.hostRows} />
        {/snippet}
        {#snippet end()}
          <TextField
            bind:value={costCap}
            label={t("newSession.costCap")}
            placeholder={t("newSession.costCapPlaceholder")}
            inputmode="decimal"
            compact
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
            onclick={() => void launch()}
          />
        {/snippet}
      </PromptFrame>
      <Stack direction="row" gap={0} align="center">
        <GatewayPicker bind:value={gateways} gateways={gatewayChoices} />
        <ChoicePicker
          bind:value={isolation}
          label={t("newSession.isolation")}
          options={isolationOptions}
          icon={FolderTree}
          showLabel
        />
      </Stack>
    </Stack>
    {#if skills.length > 0}
      <Stack direction="row">
        <Card label={t("newSession.skillsHeading")} grow>
          {#snippet header()}
            <Text size="xs" tone="mu">{t("newSession.skillsHeading")}</Text>
          {/snippet}
          <Stack direction="column" gap={1}>
            {#each skills as skill (skill.name)}
              <Button
                variant="plain"
                size="row"
                label={skill.label}
                onclick={() => {
                  prompt = `/${skill.label} `;
                }}
              >
                <Text tone="fg" size="sm" mono>{skill.label}</Text>
                <Text tone="di" size="xs" truncate>{skill.description}</Text>
              </Button>
            {/each}
          </Stack>
        </Card>
      </Stack>
    {/if}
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
