<script lang="ts">
import { untrack } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Check,
  Chip,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  CodeBrackets,
  Crumb,
  Dialog,
  DiffView,
  FileCode,
  FileText,
  Folder,
  Footer,
  GitBranch,
  GitPullRequest,
  Icon,
  IconButton,
  type IconGlyph,
  Kbd,
  Listbox,
  ListboxGroup,
  ListboxOption,
  ListboxState,
  MessageSquare,
  Notice,
  Pane,
  PanelRight,
  panelElementId,
  SearchField,
  Segmented,
  Separator,
  Sidebar,
  Spacer,
  Stack,
  TabPanel,
  Tabs,
  Text,
  TextField,
  tabElementId,
  Undo2,
} from "../lib/ui";
import { isTextEntry, listboxPressOf } from "../lib/ui/listboxPress";
import type { AgentOption } from "../model/agents";
import { checkLabel } from "../model/checkLabel";
import { launchShortcutOf, shortcutKeysOf, viewKeys } from "../model/commandShortcuts";
import { loadCommits, type SessionCommits, truncationNotice } from "../model/commits";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { sessionBadge } from "../model/groups";
import { collapsesSidebar, overlaysPanel } from "../model/layout";
import { type ListboxMoveAction, moveActive, reviewKeyAction } from "../model/listbox";
import type { Reading } from "../model/listing";
import {
  type ChecksState,
  loadApproval,
  loadPullRequestDetails,
  loadPullRequestShow,
  type PullRequest,
  type PullRequestApproval,
  type PullRequestCheck,
  type PullRequestDetails,
} from "../model/pr";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { ReviewTab } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import {
  baseNameOf,
  type ChangedFile,
  commentCountKey,
  type FileRow,
  type FileStatus,
  fileCountKey,
  loadChanges,
  patchLines,
  type ReviewChanges,
  readoutBranch,
  renderedNewLines,
  selectedFile,
  visibleFolderRows,
} from "../model/review";
import { approvePullRequest, loadChecks, loadFilePlace, mergePullRequest, openPullRequest, replyToThread, requestAgentReview, requestChanges, resolveThread, sendToAgent } from "../model/reviewActions";
import { reviewLoadOf } from "../model/reviewLoad";
import {
  fileLevelThreads,
  loadThreads,
  messageCount,
  openThreadCount,
  type ReviewThread,
  threadPlace,
  threadsAt,
} from "../model/reviewThreads";
import type { ScreenActions } from "../model/screenActions.svelte";
import { isSessionBusy, runSessionAction, settleSessionAction } from "../model/sessionAction";
import { commitAll, discardFile, loadSessionGit, pushBranch, type SessionGit } from "../model/sessionGit";
import { titleOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import ReviewDecision from "./ReviewDecision.svelte";
import ReviewPanel from "./ReviewPanel.svelte";
import ReviewThreadCard from "./ReviewThreadCard.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  actions: ScreenActions;
  agents: AgentOption[];
  reviewersPanel: boolean;
  initialTab: ReviewTab;
  onconversation: () => void;
  onchanged: () => void;
}

interface Review {
  changes: ReviewChanges;
  threads: ReviewThread[];
  pullRequest: PullRequest | null;
  details: PullRequestDetails | null;
  approval: PullRequestApproval | null;
  checks: PullRequestCheck[];
  git: SessionGit | null;
  gitFailure: Failure | null;
  commits: SessionCommits | null;
  commitsFailure: Failure | null;
}

type Tab = "files" | "conversation" | "checks" | "commits";
type View = "unified" | "split";

const editorView = "editor";
const reviewRefreshMilliseconds = 30_000;

let {
  workspace,
  registry,
  actions,
  agents,
  reviewersPanel,
  initialTab,
  onconversation,
  onchanged,
}: Props = $props();

const { language, t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const name = $derived(workspace.selectedName);
const session = $derived(workspace.selected);
const sessionProject = $derived(session === null ? "" : session.project === "" ? t("session.noProject") : session.project);
const sessionTaskTitle = $derived(session === null ? "" : titleOf(session));
const reviewRead = daemonResource(() => readReview(name ?? ""), {
  online: () => workspace.online && name !== null,
  key: () => `${reviewersPanel ? "revue" : "changes"} ${name ?? ""}`,
  abandonAfter: readAbandonMilliseconds,
});
const load = $derived(
  reviewLoadOf({ named: name !== null, online: workspace.online, value: reviewRead.value, failure: reviewRead.failure }),
);
const pullRequest = $derived(load.state === "ready" ? load.review.pullRequest : null);
const requestTitle = $derived(load.state === "ready" ? (load.review.details?.title ?? "") : "");
const changedFiles = $derived(load.state === "ready" ? load.review.changes.totals.files : 0);
const openThreads = $derived(load.state === "ready" ? openThreadCount(load.review.threads) : 0);
const commentedPaths = $derived(
  new Set(
    load.state === "ready"
      ? load.review.threads.filter((thread) => !thread.resolved).map((thread) => thread.path)
      : [],
  ),
);
const sessionViews = $derived([
  { value: "conversation", label: t("conversation.view.conversation") },
  { value: "changes", label: t("conversation.view.changesCount", { count: changedFiles }) },
  { value: "checks", label: t("git.checks") },
] as const);
let picked = $state<string | null>(null);
let query = $state("");
let tab = $state<Tab>(untrack(() => initialTab));
let view = $state<View>("unified");
let expanded = $state(false);
const viewed = new SvelteSet<string>();
let commitMessage = $state("");
let discarding = $state<string | null>(null);
let openingPr = $state(false);
const platform = globalThis.navigator?.platform ?? "";
const launchShortcut = launchShortcutOf(platform);
const launchKeys = $derived(shortcutKeysOf(launchShortcut, t));
const actionBusy = $derived(name !== null && isSessionBusy(name));
let actionFailure = $state<Failure | null>(null);
let openTitle = $state("");
let viewportWidth = $state(window.innerWidth);
let filesShown = $state(false);
let reviewersShown = $state(false);
const filesOverlay = $derived(reviewersPanel || collapsesSidebar(viewportWidth));
const reviewersOverlay = $derived(overlaysPanel(viewportWidth));
const fileList = new ListboxState();
const visibleFolders = $derived(load.state === "ready" ? visibleFolderRows(load.review.changes.files, query) : []);
const visibleFiles = $derived(visibleFolders.flatMap((group) => group.files.map((row) => row.file)));
const activeFile = $derived(selectedFile(visibleFiles, picked));
const activeIndex = $derived(activeFile === null ? -1 : visibleFiles.indexOf(activeFile));

$effect(() => {
  const next = activeIndex === -1 ? undefined : optionId(activeIndex);
  const registered = next === undefined || fileList.options.some((option) => option.id === next);
  if (registered && untrack(() => fileList.activeId) !== next) {
    fileList.activeId = next;
  }
});

$effect(() => {
  tab = initialTab;
});

$effect(() => {
  const target = name;
  if (target === null) {
    return;
  }
  picked = null;
  query = "";
  tab = untrack(() => initialTab);
  viewed.clear();
  commitMessage = "";
  discarding = null;
  actionFailure = null;
});

$effect(() => {
  if (load.state !== "ready") {
    return;
  }
  const { threads } = load.review;
  const file = tab === "files" ? activeFile : null;
  return actions.offer({
    ...(tab === "files" && filesOverlay && {
      reviewFiles: () => {
        filesShown = !filesShown;
      },
    }),
    ...(tab !== "commits" && {
      reviewCommits: () => {
        tab = "commits";
      },
    }),
    ...(file !== null && {
      reviewExpand: () => {
        expanded = !expanded;
      },
      reviewLayout: () => {
        view = view === "unified" ? "split" : "unified";
      },
    }),
    ...(discardable(file) && {
      reviewDiscard: () => {
        discarding = file.path;
      },
    }),
    ...(openThreadCount(threads) > 0 && { reviewSendAgent: () => askAgent(threads) }),
  });
});

$effect(() => reviewRead.refreshEvery(reviewRefreshMilliseconds));

async function readReview(target: string): Promise<Reading<Review>> {
  const [changes, threads, show, git, commits] = await Promise.all([
    loadChanges(target, language),
    loadThreads(target, language),
    loadPullRequestShow(target, language),
    loadSessionGit(target, language),
    loadCommits(target, language),
  ]);
  if (!changes.ok) {
    return { ok: false, failure: changes.failure };
  }
  if (!threads.ok) {
    return { ok: false, failure: threads.failure };
  }
  if (!show.ok) {
    return { ok: false, failure: show.failure };
  }
  const pullRequest = show.value.recorded ? show.value.pullRequest : null;
  const checks = pullRequest === null ? { ok: true as const, value: [] } : await loadChecks(target, language);
  if (!checks.ok) {
    return { ok: false, failure: checks.failure };
  }
  const details = pullRequest === null ? { ok: true as const, value: null } : await loadPullRequestDetails(target, language);
  if (!details.ok) {
    return { ok: false, failure: details.failure };
  }
  const approval =
    pullRequest === null || !reviewersPanel
      ? { ok: true as const, value: null }
      : await loadApproval(target, language);
  if (!approval.ok) {
    return { ok: false, failure: approval.failure };
  }
  return {
    ok: true,
    value: {
      changes: changes.value,
      threads: threads.value,
      pullRequest,
      details: details.value,
      approval: approval.value,
      checks: checks.value,
      git: git.ok ? git.value : null,
      gitFailure: git.ok ? null : git.failure,
      commits: commits.ok ? commits.value : null,
      commitsFailure: commits.ok ? null : commits.failure,
    },
  };
}

async function runAction(action: (target: string) => Promise<Failure | null>, after: () => void = () => {}) {
  const target = name;
  if (target === null) {
    return;
  }
  const outcome = await runSessionAction(target, () => action(target));
  if (outcome.status === "busy") {
    return;
  }
  await settleSessionAction(
    target,
    () => name ?? "",
    outcome.failure,
    () => {
      onchanged();
      return reviewRead.reload();
    },
    (failure) => {
      actionFailure = failure;
    },
    after,
  );
}

function sendReply(threadId: string, body: string, after: () => void) {
  void runAction((target) => replyToThread(target, threadId, body, language), after);
}

function resolveThreadRequest(threadId: string) {
  void runAction((target) => resolveThread(target, threadId, language));
}

function openRequest() {
  const title = openTitle.trim();
  if (title === "") {
    return;
  }
  void runAction((target) => openPullRequest(target, title, language), () => {
    openTitle = "";
  });
}

function commitChanges() {
  const message = commitMessage.trim();
  if (message === "") {
    return;
  }
  void runAction((target) => commitAll(target, message, language), () => {
    commitMessage = "";
  });
}

function pushChanges() {
  void runAction((target) => pushBranch(target, language));
}

function discardable(file: ChangedFile | null): file is ChangedFile & { fingerprint: string } {
  return file !== null && file.status === "modified" && file.fingerprint !== null;
}

function discardChange(path: string, fingerprint: string) {
  void runAction((target) => discardFile(target, path, fingerprint, language), () => {
    discarding = null;
  });
}

function askAgent(threads: ReviewThread[]) {
  const open = threads.filter((thread) => !thread.resolved);
  const lines = open.map((thread) => `- ${threadPlace(thread)} : ${thread.comments[0]?.body ?? ""}`);
  const text = [t("review.agentRequest"), ...lines].join("\n");
  void runAction((target) => sendToAgent(target, text, language));
}

function approve(headSha: string) {
  void runAction((target) => approvePullRequest(target, headSha, language));
}

function askChanges(headSha: string, body: string, after: () => void) {
  void runAction((target) => requestChanges(target, headSha, body, language), after);
}

function askAgentReview(agent: string) {
  void runAction((target) => requestAgentReview(target, agent, language));
}

function mergeRequest(headSha: string) {
  void runAction((target) => mergePullRequest(target, headSha, language));
}

async function openInEditor(path: string) {
  const target = name;
  if (target === null) {
    return;
  }
  const place = await loadFilePlace(target, path, null, language);
  if (target !== name) {
    return;
  }
  if (!place.ok) {
    actionFailure = place.failure;
    return;
  }
  const { session: owner, line } = place.value;
  registry.open({
    source: "plugin",
    view: editorView,
    params: { session: owner, path: place.value.path, line: String(line) },
  });
}

function fileLabel(file: ChangedFile): string {
  return file.oldPath === null ? file.path : t("review.rename", { from: file.oldPath, to: file.path });
}

function statusLabel(status: FileStatus): string {
  return t(`review.status.${status}`);
}

function sessionViewOf(shown: Tab): "changes" | "checks" | undefined {
  if (shown === "commits") {
    return undefined;
  }
  return shown === "checks" ? "checks" : "changes";
}

function checksTone(checks: ChecksState): "ok" | "err" | "warn" | "di" {
  if (checks === "passed") {
    return "ok";
  }
  if (checks === "failed") {
    return "err";
  }
  if (checks === "pending" || checks === "action_required") {
    return "warn";
  }
  return "di";
}

const checksGlyphs = {
  unknown: CircleDashed,
  none: CircleDashed,
  pending: CircleDashed,
  passed: CircleCheck,
  failed: CircleX,
  action_required: CircleAlert,
} as const satisfies Record<ChecksState, IconGlyph>;

function checksGlyph(checks: ChecksState): IconGlyph {
  return checksGlyphs[checks];
}

function chipTone(checks: ChecksState): "ok" | "err" | "warn" | "neutral" {
  const tone = checksTone(checks);
  return tone === "di" ? "neutral" : tone;
}

function checkTone(conclusion: string, status: string): "ok" | "err" | "warn" | "di" {
  if (conclusion === "success") {
    return "ok";
  }
  if (status !== "completed") {
    return "warn";
  }
  return conclusion === "" || conclusion === "neutral" || conclusion === "skipped" ? "di" : "err";
}

function openThreadsText(threads: ReviewThread[]): string {
  const open = openThreadCount(threads);
  if (open === 0) {
    return t("review.gate.none");
  }
  return open === 1 ? t("review.gate.openOne") : t("review.gate.openCount", { count: open });
}

function sendAgentLabel(threads: ReviewThread[]): string {
  const open = openThreadCount(threads);
  const count = open === 1 ? t("review.sendAgent.oneThread") : t("review.sendAgent.threads", { count: open });
  return `${t("review.sendAgent")}, ${count}`;
}

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function focusOption(index: number) {
  if (isTextEntry(document.activeElement)) {
    return;
  }
  document.getElementById(optionId(index))?.focus();
}

function chooseFile(path: string) {
  picked = path;
  if (filesOverlay) {
    filesShown = false;
  }
}

function moveFile(files: ChangedFile[], current: ChangedFile | null, action: ListboxMoveAction) {
  const index = files.findIndex((file) => file.path === current?.path);
  const nextIndex = moveActive(files.length, index, action, false);
  const next = files[nextIndex];
  if (next !== undefined) {
    picked = next.path;
    focusOption(nextIndex);
  }
}

function onkeydown(event: KeyboardEvent) {
  if (event.defaultPrevented) {
    return;
  }
  if (load.state !== "ready" || tab !== "files") {
    return;
  }
  const action = reviewKeyAction(listboxPressOf(event), {
    count: visibleFiles.length,
    dialogOpen: openingPr,
    canOpenPullRequest: name !== null && load.review.pullRequest === null,
  });
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "launch") {
    openingPr = true;
    return;
  }
  moveFile(visibleFiles, activeFile, action);
}
</script>

<svelte:window bind:innerWidth={viewportWidth} {onkeydown} />

{#snippet openPrButton()}
  <Button variant="accent" size="sm" icon={GitPullRequest} iconSize={13} disabled={actionBusy} keyshortcuts={launchShortcut} fid="review-open-pr" onclick={() => { openingPr = true; }}>
    {t("review.openPr.send")}
    <Stack direction="row" gapCss="var(--space-8)" align="center">
      <Kbd decorative fid="review-open-pr-ctrl">{launchKeys[0]}</Kbd>
      <Kbd decorative fid="review-open-pr-enter">{launchKeys[1]}</Kbd>
    </Stack>
  </Button>
{/snippet}

<Pane label={t("review.label")}>
  {#snippet header()}
    {#if session === null}
      <Text as="h2" size="md" weight={600}>{t("review.title")}</Text>
      {#if name !== null}
        <Text size="xs" tone="di" mono truncate>{name}</Text>
      {/if}
    {:else}
      <Crumb
        initials={session.project === "" ? undefined : projectMonogram(projectMarkOf(session.project, workspace.projects))}
        project={sessionProject}
        title={reviewersPanel && pullRequest !== null ? `#${pullRequest.number} ${requestTitle}` : sessionTaskTitle}
      />
    {/if}
    {#if reviewersPanel && pullRequest !== null}
      <Chip tone={chipTone(pullRequest.checks)} icon={checksGlyph(pullRequest.checks)} iconSize={11}>{t(`review.checksChip.${pullRequest.checks}`)}</Chip>
      <Spacer />
      {#if pullRequest.state === "open"}
        {#key name}
          <ReviewDecision
            {agents}
            headSha={pullRequest.headSha}
            approved={load.state === "ready" && load.review.approval?.approvedBySelf === true}
            busy={actionBusy || !workspace.online}
            onreview={askAgentReview}
            onchanges={askChanges}
            onapprove={approve}
          />
        {/key}
      {/if}
    {:else if reviewersPanel && load.state === "ready" && name !== null}
      <Spacer />
      {@render openPrButton()}
    {:else if changedFiles > 0}
      <Segmented
        label={t("conversation.views")}
        options={sessionViews}
        value={sessionViewOf(tab)}
        onselect={(next) => {
          if (next === "conversation") {
            onconversation();
          } else {
            tab = next === "checks" ? "checks" : "files";
          }
        }}
      />
    {/if}
  {/snippet}
  {#if name === null}
    <Stack padding={4}>
      <Text size="md" tone="di">{t("review.noSession")}</Text>
    </Stack>
  {:else if load.state === "loading"}
    <Stack padding={4}>
      <Text size="md" tone="di">{t("review.loading")}</Text>
    </Stack>
  {:else if load.state === "offline"}
    <Stack padding={4}>
      <Text size="md" tone="di">{t("review.offline")}</Text>
    </Stack>
  {:else if load.state === "failed"}
    <Stack padding={4}>
      <Notice
        lead={failureLead(load.failure, t)}
        detail={failureDetail(load.failure, t)}
      />
    </Stack>
  {:else}
    {#if load.failure !== null}
      <Stack padding={4}>
        <Notice lead={failureLead(load.failure, t)} detail={failureDetail(load.failure, t)} />
      </Stack>
    {/if}
    {#if reviewRead.stale}
      <Stack padding={4}>
        <Notice lead={t("daemon.stale")} />
      </Stack>
    {/if}
    {#snippet threadCard(thread: ReviewThread, indent: string, resolvable: boolean)}
      <Stack paddingCss={indent}>
        <ReviewThreadCard
          {thread}
          {agents}
          {resolvable}
          now={workspace.now}
          busy={actionBusy}
          onreply={(body, after) => sendReply(thread.id, body, after)}
          onresolve={() => resolveThreadRequest(thread.id)}
          onfix={() => askAgent([thread])}
        />
      </Stack>
    {/snippet}
    {@const review = load.review}
    {@const changes = review.changes}
    {@const branch = readoutBranch(review.git, changes.head)}
    {@const visible = visibleFiles}
    {@const current = selectedFile(visible, picked)}
    {@const currentLines = current === null ? [] : patchLines(current.patch)}
    {@const renderedLines = renderedNewLines(currentLines, !expanded, view === "split")}
    {@const currentThreads = current === null ? [] : review.threads.filter((thread) => thread.path === current.path)}
    {@const fileThreads = current === null ? [] : fileLevelThreads(review.threads, current.path, renderedLines)}
    {#snippet diffNote(message: string, tone: "di" | "warn")}
      <Stack padding={3}>
        <Text size="md" {tone}>{message}</Text>
      </Stack>
    {/snippet}
    <Stack direction="column" grow relative>
      {#if reviewersPanel || changedFiles === 0 || filesOverlay}
      <Stack direction="row" gap={2} align="center" paddingCss="0 var(--space-16)" height="var(--space-40)" underlined fid="review-tabs-bar">
        <Tabs
          variant="bar"
          id="review-tabs"
          label={t("review.tabsLabel")}
          tabs={[
            { id: "files", label: t("review.tab.files", { count: changes.totals.files }) },
            { id: "conversation", label: t("review.tab.conversation", { count: messageCount(review.threads) }) },
            { id: "checks", label: t("review.tab.checks", { count: review.checks.length }) },
            { id: "commits", label: t("review.tab.commits", { count: review.commits?.total ?? 0 }) },
          ]}
          active={tab}
          onselect={(value) => {
            tab = value;
          }}
        />
        {#if !reviewersPanel && tab === "files" && filesOverlay}
          <Button variant="ghost" size="sm" onclick={() => { filesShown = !filesShown; }}>
            {filesShown ? t("review.files.hide") : t("review.files.show")}
          </Button>
        {/if}
        <Spacer />
        {#if reviewersPanel}
          <Stack direction="row" gap={2} align="center" minWidthCss="0">
            <Stack direction="row" gapCss="var(--space-4)" align="center" minWidthCss="0">
              <Icon glyph={GitBranch} size={13} tone="mu" />
              <Text size="caption" tone="mu" mono truncate title={branch}>{branch}</Text>
            </Stack>
            <Text tone="di" minWidth="max-content">→</Text>
            <Text size="caption" tone="di" mono truncate minWidth="{Math.min(changes.base.length, 8)}ch" title={changes.base}>{changes.base}</Text>
          </Stack>
        {/if}
        {#if tab === "files" && !(reviewersPanel && reviewersOverlay)}
          <Stack direction="row" gap={1} align="center" marginCss={reviewersPanel ? "0 0 0 var(--space-10)" : undefined}>
            <Stack direction="row" gapCss="var(--space-6)" align="center">
              <Kbd>{viewKeys.reviewNext}</Kbd><Kbd>{viewKeys.reviewPrevious}</Kbd>
            </Stack>
            <Text size="xs" tone="di" wrap="nowrap">{t("review.nextFile")}</Text>
          </Stack>
        {/if}
        {#if reviewersPanel && tab === "files" && reviewersOverlay}
          <IconButton glyph={PanelRight} size="sm" label={t("review.reviewers.label")} active={reviewersShown} expanded={reviewersShown} onclick={() => { reviewersShown = !reviewersShown; }} />
        {/if}
      </Stack>
      {/if}
    <Stack direction="row" align="stretch" grow relative>
      {#if tab === "files" && (!filesOverlay || filesShown)}
          {#snippet fileRows(folder: string, shown: FileRow[])}
          {#if folder !== ""}
            <Stack direction="row" align="center" gap={2} height="var(--space-28)" paddingCss="0 var(--space-8)">
              <Icon glyph={Folder} size={13} tone="mu" />
              <Text size="sm" tone="tx" mono truncate>{folder}</Text>
            </Stack>
          {/if}
          {#each shown as { file, index } (file.path)}
            <ListboxOption id={optionId(index)} {index} selected={current?.path === file.path} row onchoose={() => chooseFile(file.path)}>
              <Stack direction="row" gap={2} align="center" paddingCss={folder === "" ? undefined : "0 0 0 var(--space-14)"}>
                    <Icon glyph={file.path.endsWith(".md") ? FileText : FileCode} size={13} tone={file.path.endsWith(".md") ? "ok" : "warn"} />
                    {#if commentedPaths.has(file.path)}
                      <Icon glyph={MessageSquare} size={11} tone="warn" />
                    {/if}
                    <Text size="sm" tone="tx" mono truncate title={fileLabel(file)}>{baseNameOf(file.path)}</Text>
                    {#if viewed.has(file.path)}
                      <Icon glyph={Check} size={11} tone="di" label={t("review.viewed")} />
                    {:else if file.status !== "modified"}
                      <Text size="xs" tone="di" wrap="nowrap">{statusLabel(file.status)}</Text>
                    {/if}
                    {#if file.added > 0}
                      <Text size="xs" tone="sage" numeric>+{file.added}</Text>
                    {/if}
                    {#if file.removed > 0}
                      <Text size="xs" tone="ci-failed" numeric>−{file.removed}</Text>
                    {/if}
                  </Stack>
                </ListboxOption>
          {/each}
          {/snippet}
          <Sidebar label={t("review.filesLabel")} width={264}>
            {#snippet header()}
              <Stack direction="column" grow>
                <Stack paddingCss="var(--space-10) 0 var(--space-6)">
                  <SearchField bind:value={query} label={t("review.searchLabel")} placeholder={t("review.search")} />
                </Stack>
                <Stack direction="row" align="center" paddingCss="var(--space-4) var(--space-12) var(--space-6)" marginCss="0 calc(var(--space-8) * -1)" gapCss="normal" fid="review-counters">
                  <Text size="xs" tone="di" weight={500} numeric wrap="nowrap">{t(fileCountKey(changes.totals.files), { files: changes.totals.files })}, {t(commentCountKey(openThreads), { count: openThreads })}</Text>
                  <Spacer />
                  <Stack marginCss="0 0 0 var(--space-6)">
                    <Text size="xs" tone="sage" numeric>+{changes.totals.added}</Text>
                  </Stack>
                  <Stack marginCss="0 0 0 var(--space-6)">
                    <Text size="xs" tone="ci-failed" numeric>−{changes.totals.removed}</Text>
                  </Stack>
                </Stack>
              </Stack>
            {/snippet}
            {#if name !== null && review.git !== null}
              <Stack direction="column" gap={2} padding={3}>
                <Stack direction="row" gap={2} align="center">
                  <Text size="sm" tone="tx" mono truncate>{review.git.branch}</Text>
                  <Text size="xs" tone="di" truncate>{t("review.git.base", { base: review.git.base })}</Text>
                </Stack>
                {#if review.git.ahead > 0}
                  <Text size="xs" tone="warn">{t("review.git.ahead", { count: review.git.ahead })}</Text>
                  {#each review.git.unpushed as commit (commit.sha)}
                    <Text size="xs" tone="di" mono truncate>{commit.sha} {commit.subject}</Text>
                  {/each}
                {/if}
                <TextField bind:value={commitMessage} label={t("review.git.message")} placeholder={t("review.git.messagePlaceholder")} />
                <Stack direction="row" gap={2} align="end">
                  <Button variant="primary" disabled={actionBusy || commitMessage.trim() === "" || changes.files.length === 0} onclick={commitChanges}>
                    {t("review.git.commit")}
                  </Button>
                  <Button variant="outline" disabled={actionBusy || (review.git.pushed && review.git.ahead === 0)} onclick={pushChanges}>
                    {t("review.git.push")}
                  </Button>
                </Stack>
              </Stack>
              <Separator />
            {:else if name !== null && review.gitFailure !== null}
              <Stack padding={3}>
                <Notice
                  lead={t("review.git.unavailable")}
                  detail={failureDetail(review.gitFailure, t)}
                />
              </Stack>
              <Separator />
            {/if}
            {#if changes.truncated}
              <Text size="xs" tone="warn">{t("review.truncated")}</Text>
            {/if}
            {#if changes.files.length === 0}
              <Text size="xs" tone="di">{t("review.none")}</Text>
            {:else if visible.length === 0}
              <Text size="xs" tone="di">{t("review.noMatch")}</Text>
            {/if}
            <Listbox id={listId} label={t("review.filesLabel")} list={fileList} unbounded>
            <Stack direction="column" paddingCss="0 var(--space-4)">
              {#each visibleFolders as group (group.folder)}
                {#if group.folder === ""}
                  {@render fileRows(group.folder, group.files)}
                {:else}
                  <ListboxGroup label={group.folder}>
                    {@render fileRows(group.folder, group.files)}
                  </ListboxGroup>
                {/if}
              {/each}
            </Stack>
            </Listbox>
            {#snippet footer()}
              <Stack direction="column" gap={0} padding={3}>
                <Stack paddingCss="0 0 var(--space-6)">
                  <Text size="xs" tone="di">{t("review.gate.label")}</Text>
                </Stack>
                {#if review.pullRequest !== null}
                  <Stack direction="row" align="center" gap={2} height="var(--space-24)">
                    <Text size="sm" tone={checksTone(review.pullRequest.checks)}>
                      {t("git.checks")}: {t(`git.checksState.${review.pullRequest.checks}`)}
                    </Text>
                  </Stack>
                {/if}
                <Stack direction="row" align="center" gap={2} height="var(--space-24)">
                  {#if openThreads > 0}
                    <Icon glyph={CircleAlert} size={14} tone="warn" />
                  {/if}
                  <Text size="sm" tone="tx">{openThreadsText(review.threads)}</Text>
                </Stack>
              </Stack>
            {/snippet}
          </Sidebar>
      {/if}
      <Stack direction="column" grow>
    <TabPanel id={panelElementId("review-tabs")} labelledBy={tabElementId("review-tabs", tab)} grow>
    {#if tab === "conversation"}
      <Stack direction="column" gap={3} padding={3} grow>
        {#if review.threads.length === 0}
          <Text size="md" tone="di">{t("review.conversation.empty")}</Text>
        {/if}
        {#each review.threads as thread (thread.id)}
          <Text size="xs" tone="di" mono>{threadPlace(thread)}</Text>
          {@render threadCard(thread, "0", true)}
        {/each}
      </Stack>
    {:else if tab === "checks"}
      <Stack direction="column" gap={2} padding={3} grow>
        {#if review.pullRequest === null}
          <Text size="md" tone="di">{t("review.gate.noPr")}</Text>
        {:else if review.checks.length === 0}
          <Text size="md" tone="di">{t("review.checks.empty")}</Text>
        {:else}
          {#each review.checks as check (check.name)}
            <Stack direction="row" gap={3} align="center">
              <Text size="sm" tone={checkTone(check.conclusion, check.status)} weight={600}>
                {checkLabel(check, t)}
              </Text>
              <Text size="sm" tone="tx" mono truncate>{check.name}</Text>
            </Stack>
          {/each}
        {/if}
      </Stack>
    {:else if tab === "commits"}
      <Stack direction="column" gap={2} padding={3} grow>
        {#if review.commitsFailure !== null}
          <Notice
            lead={t("review.commits.unavailable")}
            detail={failureDetail(review.commitsFailure, t)}
          />
        {:else if review.commits !== null}
          {@const notice = truncationNotice(review.commits, t)}
          {#if review.commits.commits.length === 0}
            <Text size="md" tone="di">{t("review.commits.empty")}</Text>
          {/if}
          {#each review.commits.commits as commit (commit.sha)}
            <Stack direction="row" gap={3} align="center">
              <Text size="xs" tone="di" mono wrap="nowrap">{commit.shortSha}</Text>
              <Text size="sm" tone="tx" truncate title={commit.subject}>{commit.subject}</Text>
              <Spacer />
              <Text size="xs" tone="di" truncate title={commit.author}>{commit.author}</Text>
              <Text size="xs" tone="di" numeric wrap="nowrap">{formatDateTime(language, commit.authoredAt)}</Text>
            </Stack>
          {/each}
          {#if notice !== null}
            <Text size="xs" tone="warn">{notice}</Text>
          {/if}
        {/if}
      </Stack>
    {:else}
      <Stack direction="row" align="stretch" grow>
          <Stack direction="column" grow>
            {#if current !== null}
              <Stack direction="row" gap={reviewersPanel ? 2 : 1.5} align="center" paddingCss="0 var(--space-16)" minHeight="var(--space-40)" narrowWrap sunk underlined>
                <Icon glyph={FileCode} size={14} tone="warn" />
                <Text size="sm" tone="fg" mono truncate title={fileLabel(current)}>{fileLabel(current)}</Text>
                <Stack direction="row" gapCss={reviewersPanel ? "var(--space-4)" : "var(--space-6)"} align="center">
                  <Text size="xs" tone="sage" numeric>+{current.added}</Text>
                  <Text size="xs" tone="ci-failed" numeric>−{current.removed}</Text>
                </Stack>
                <Text size="xs" tone="di" wrap="nowrap">{t("review.position", { index: visible.indexOf(current) + 1, total: visible.length })}</Text>
                <Spacer />
                {#if discardable(current) && discarding === current.path}
                  <Button variant="danger" size="sm" disabled={actionBusy} onclick={() => discardChange(current.path, current.fingerprint)}>
                    {t("review.discard.confirm")}
                  </Button>
                  <Button variant="ghost" size="sm" onclick={() => { discarding = null; }}>
                    {t("review.discard.cancel")}
                  </Button>
                {/if}
                {#if reviewersPanel && registry.viewScreen(editorView) !== null}
                  <Button variant="ghost" size="sm" icon={CodeBrackets} iconSize={12} onclick={() => void openInEditor(current.path)}>
                    {t("review.openInEditor")}
                  </Button>
                {/if}
                <Button variant="outline" size="sm" loose={!reviewersPanel} iconBleed={!reviewersPanel} icon={Check} iconSize={12} pressed={viewed.has(current.path)} onclick={() => {
                  if (viewed.has(current.path)) {
                    viewed.delete(current.path);
                  } else {
                    viewed.add(current.path);
                  }
                }}>
                  {t("review.viewed")}
                </Button>
                {#if !reviewersPanel}
                  <Button variant="ghost" size="sm" onclick={() => { expanded = !expanded; }}>
                    {expanded ? t("review.collapseAll") : t("review.expandAll")}
                  </Button>
                  <Segmented
                    loose
                    label={t("review.view.label")}
                    options={[
                      { value: "unified", label: t("review.view.unified") },
                      { value: "split", label: t("review.view.split") },
                    ]}
                    value={view}
                    onselect={(value) => {
                      view = value;
                    }}
                  />
                {/if}
              </Stack>
              {#if discarding === current.path}
                <Stack direction="column" padding={2} paddingX={4}>
                  <Text size="xs" tone="err" wrap="words">{t("review.discard.warning")}</Text>
                </Stack>
              {/if}
            {/if}
            <Stack direction="column" grow>
              {#if current === null}
                {@render diffNote(t("review.selectFile"), "di")}
              {:else}
                {#each fileThreads as thread (thread.id)}
                  {@render threadCard(thread, "var(--space-6) var(--space-16) var(--space-8)", false)}
                {/each}
                {#if current.binary}
                  {@render diffNote(t("review.binary"), "di")}
                {:else if current.patch === ""}
                  {@render diffNote(t("review.noPatch"), "di")}
                {:else}
                  <Stack direction="column" paddingCss="var(--space-4) 0 var(--space-12)" grow>
                    <DiffView lines={currentLines} path={current.path} variant="review" folded={!expanded} split={view === "split"}>
                      {#snippet afterLine(line)}
                        {#each threadsAt(currentThreads, current.path, line.newLine) as thread (thread.id)}
                          {@render threadCard(thread, "var(--space-6) var(--space-16) var(--space-8) 104px", false)}
                        {/each}
                      {/snippet}
                    </DiffView>
                  </Stack>
                {/if}
                {#if current.truncated}
                  {@render diffNote(t("review.truncatedFile"), "warn")}
                {/if}
              {/if}
            </Stack>
            {#if !reviewersPanel}
              <Footer minHeight="var(--size-52)" paddingX={4} fid="review-footer">
                <Stack direction="row" gap={2} align="center" grow basisCss="var(--space-120)" minWidthCss="var(--size-140)">
                  <Text size="sm" tone="mu" wrap="nowrap">
                    <Stack direction="row" gap={1} align="center" height="var(--size-16-67)" minWidthCss="0" fid="review-branch">
                      <Icon glyph={GitBranch} size={13} tone="mu" />
                      <Text size="caption" tone="mu" mono truncate minWidth="12ch" title={branch} fid="review-branch-name">{branch}</Text>
                    </Stack>
                  </Text>
                  <Text tone="di" fid="review-arrow">→</Text>
                  <Text size="caption" tone="di" mono truncate title={changes.base} fid="review-base">{changes.base}</Text>
                </Stack>
                <Stack direction="row" gap={2} align="center" scrollX>
                  {#if current !== null && discardable(current) && discarding !== current.path}
                    <Button variant="ghost" size="sm" icon={Undo2} iconSize={13} disabled={actionBusy} fid="review-discard" onclick={() => { discarding = current.path; }}>
                      {t("review.discard.file")}
                    </Button>
                  {/if}
                  <Button variant="outline" size="sm" icon={MessageSquare} iconSize={13} disabled={actionBusy || openThreadCount(review.threads) === 0} label={sendAgentLabel(review.threads)} fid="review-send-agent" onclick={() => askAgent(review.threads)}>
                    {t("review.sendAgent")}
                    <Stack direction="row" align="center" marginCss="0 0 0 var(--space-2)">
                      <Chip tone="warn" size="xs" fid="review-send-agent-count">{openThreadCount(review.threads)}</Chip>
                    </Stack>
                  </Button>
                  {#if review.pullRequest === null}
                    {@render openPrButton()}
                  {/if}
                </Stack>
              </Footer>
            {/if}
          </Stack>
          {#if reviewersPanel && (!reviewersOverlay || reviewersShown)}
            <ReviewPanel
              threads={review.threads}
              pullRequest={review.pullRequest}
              approval={review.approval}
              {agents}
              {session}
              sessionState={session === null ? null : sessionBadge(session, workspace.signalsOf(session.name)).kind}
              personName={workspace.person?.name ?? ""}
              now={workspace.now}
              busy={actionBusy}
              overlay={reviewersOverlay}
              onmerge={mergeRequest}
            />
          {/if}
      </Stack>
    {/if}
    </TabPanel>
      </Stack>
    </Stack>
    </Stack>
    {#if openingPr && name !== null && review.pullRequest === null}
      <Dialog title={t("review.openPr.dialogTitle")} closeLabel={t("review.openPr.close")} onclose={() => { openingPr = false; }}>
        <TextField bind:value={openTitle} label={t("review.openPr.label")} placeholder={t("review.openPr.placeholder")} />
        {#snippet footer()}
          <Button variant="ghost" onclick={() => { openingPr = false; }}>{t("review.openPr.cancel")}</Button>
          <Button variant="primary" disabled={actionBusy || openTitle.trim() === ""} onclick={() => { openingPr = false; openRequest(); }}>
            {t("review.openPr.send")}
          </Button>
        {/snippet}
      </Dialog>
    {/if}
    {#if actionFailure !== null}
      <Stack padding={3}>
        <Notice
          lead={failureLead(actionFailure, t)}
          detail={failureDetail(actionFailure, t)}
        />
      </Stack>
    {/if}
  {/if}
</Pane>
