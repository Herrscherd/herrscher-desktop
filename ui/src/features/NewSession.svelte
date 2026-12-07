<script lang="ts">
import { onMount, untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  ArrowUp,
  Button,
  Card,
  Dialog,
  Field,
  Icon,
  IconButton,
  Kbd,
  LoaderCircle,
  Notice,
  Select,
  type SelectGroup,
  Spacer,
  Stack,
  Text,
  TextArea,
  TextField,
} from "../lib/ui";
import type { AgentOption } from "../model/agents";
import {
  branchChoicesLoader,
  branchPickerStatus,
  branchProjectOf,
} from "../model/branchChoices";
import { loadAgents, loadBranches, loadModels } from "../model/creation";
import type { Reading } from "../model/listing";
import { type ModelOption, modelByKey } from "../model/models";
import {
  approvalModeOf,
  approvalModes,
  canLaunch,
  isCostCap,
  isLaunchKey,
  projectsOf,
  type SessionDraft,
  withProject,
} from "../model/newSession";
import type { Workspace } from "../model/workspace.svelte";
import type { BranchList } from "../model/worktrees";
import AgentPicker from "./AgentPicker.svelte";
import BranchField from "./BranchField.svelte";
import ModelPicker from "./ModelPicker.svelte";

interface Props {
  workspace: Workspace;
  onclose: () => void;
}

let { workspace, onclose }: Props = $props();

const { language, t } = useLocale();
let prompt = $state("");
let project = $state("");
let base = $state("");
let agent = $state("");
let modelChoice = $state("");
let approvals = $state("ask");
let costCap = $state("");
let models = $state<ModelOption[]>([]);
let agents = $state<AgentOption[]>([]);
const branchDebounceMs = 300;
let branches = $state<Reading<BranchList> | null>(null);
let listingFailure = $state<Failure | null>(null);
let launching = $state(false);
let launchFailure = $state<Failure | null>(null);
let refusal = $state<string | null>(null);

const chosenModel = $derived(modelByKey(models, modelChoice));
const draft = $derived<SessionDraft>({
  prompt,
  project,
  base,
  agent,
  model: chosenModel === null ? null : { id: chosenModel.id, vendor: chosenModel.vendor },
  approvals: approvalModeOf(approvals),
  costCap,
});
const ready = $derived(canLaunch(draft) && !launching);
const projects = $derived(projectsOf(workspace.sessions));
const branchProject = $derived(branchProjectOf(project));
const branchList = $derived(branches?.ok ? branches.value : null);
const branchStatus = $derived(branchPickerStatus(branchProject, branches));
const notice = $derived(launchFailure ?? listingFailure);
const approvalGroups: SelectGroup[] = [
  {
    label: null,
    options: approvalModes.map((mode) => ({ value: mode, label: t(`newSession.approval.${mode}`) })),
  },
];

onMount(() => {
  void loadChoices();
});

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
}

async function loadChoices() {
  const [modelListing, agentListing] = await Promise.all([
    loadModels(language),
    loadAgents(language),
  ]);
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
    refusal = outcome.reason;
  } else {
    launchFailure = outcome.failure;
  }
}

function onPromptKeydown(event: KeyboardEvent) {
  if (isLaunchKey(event)) {
    event.preventDefault();
    void launch();
  }
}
</script>

<Dialog title={t("newSession.title")} closeLabel={t("newSession.close")} {onclose}>
  {#snippet hints()}
    <Kbd>{t("search.shortcutModifier")}</Kbd>
    <Kbd>{t("keys.enter")}</Kbd>
    <Text size="xs" tone="mu">{t("newSession.launchHint")}</Text>
    <Kbd>{t("keys.escape")}</Kbd>
    <Text size="xs" tone="mu">{t("newSession.closeHint")}</Text>
  {/snippet}
  <Text as="p" weight={500} tone="fg">{t("newSession.heading")}</Text>
  {#if projects.length > 0}
    <Stack direction="row" gap={2} wrap>
      {#each projects as known (known)}
        <Button
          size="sm"
          variant={known === project ? "strong" : "outline"}
          onclick={() => chooseProject(known)}>{known}</Button
        >
      {/each}
    </Stack>
  {/if}
  <Field term={t("newSession.project")}>
    <TextField
      bind:value={() => project, chooseProject}
      label={t("newSession.project")}
      placeholder={t("newSession.projectPlaceholder")}
    />
  </Field>
  {#if draft.project.trim() === ""}
    <Text size="xs" tone="mu">{t("newSession.projectRequired")}</Text>
  {/if}
  <Field term={t("newSession.base")}>
    <BranchField bind:value={base} label={t("newSession.base")} branches={branchList} status={branchStatus} />
  </Field>
  <Card>
    <TextArea
      bind:value={prompt}
      label={t("newSession.heading")}
      placeholder={t("newSession.promptPlaceholder")}
      focusOnMount
      onkeydown={onPromptKeydown}
    />
    <Stack direction="row" gap={2} align="center" wrap padding={2}>
      <AgentPicker bind:value={agent} {agents} />
      <ModelPicker bind:value={modelChoice} {models} />
      <Select bind:value={approvals} label={t("newSession.approvals")} groups={approvalGroups} />
      <TextField
        bind:value={costCap}
        label={t("newSession.costCap")}
        placeholder={t("newSession.costCapPlaceholder")}
        inputmode="decimal"
        compact
      />
      <Spacer />
      {#if launching}
        <Icon glyph={LoaderCircle} tone="di" spin />
        <Text size="xs" tone="di">{t("newSession.creating")}</Text>
      {/if}
      <IconButton
        glyph={ArrowUp}
        label={t("newSession.submit")}
        variant="send"
        disabled={!ready}
        onclick={() => void launch()}
      />
    </Stack>
  </Card>
  {#if !isCostCap(costCap)}
    <Text size="xs" tone="err">{t("newSession.costCapInvalid")}</Text>
  {/if}
  {#if refusal !== null}
    <Notice lead={t("newSession.notCreated")} detail={refusal} />
  {/if}
  {#if notice !== null}
    <Notice
      lead={t(`failure.${notice.code}`)}
      detail={notice.detail === "" ? t("daemon.noDetail") : notice.detail}
    />
  {/if}
</Dialog>
