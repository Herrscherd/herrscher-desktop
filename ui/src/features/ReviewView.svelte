<script lang="ts">
import { untrack } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Check,
  Chip,
  CircleAlert,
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
  Kbd,
  Listbox,
  ListboxGroup,
  ListboxOption,
  ListboxState,
  MessageSquare,
  Monogram,
  Notice,
  Pane,
  panelElementId,
  Reply,
  SearchField,
  Segmented,
  Separator,
  Sidebar,
  SidePanel,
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
import { agentInitial } from "../model/agents";
import { checkLabel } from "../model/checkLabel";
import { launchShortcutOf, shortcutKeysOf, viewKeys } from "../model/commandShortcuts";
import { loadCommits, type SessionCommits, truncationNotice } from "../model/commits";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { collapsesSidebar, overlaysPanel } from "../model/layout";
import { type ListboxMoveAction, moveActive, reviewKeyAction } from "../model/listbox";
import type { Reading } from "../model/listing";
import {
  type ChecksState,
  loadPullRequestDetails,
  loadPullRequestShow,
  type PullRequest,
  type PullRequestCheck,
  type PullRequestDetails,
} from "../model/pr";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { ReviewTab } from "../model/registry";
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
import { loadChecks, openPullRequest, replyToThread, resolveThread, sendToAgent } from "../model/reviewActions";
import { ageOf, reviewersOf } from "../model/reviewers";
import { reviewLoadOf } from "../model/reviewLoad";
import {
  fileLevelThreads,
  loadThreads,
  openThreadCount,
  type ReviewThread,
  threadPlace,
  threadsAt,
} from "../model/reviewThreads";
import { isSessionBusy, runSessionAction, settleSessionAction } from "../model/sessionAction";
import { commitAll, discardFile, loadSessionGit, pushBranch, type SessionGit } from "../model/sessionGit";
import { titleOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
  reviewersPanel?: boolean;
  initialTab?: ReviewTab;
  onconversation?: () => void;
}

interface Review {
  changes: ReviewChanges;
  threads: ReviewThread[];
  pullRequest: PullRequest | null;
  details: PullRequestDetails | null;
  checks: PullRequestCheck[];
  git: SessionGit | null;
  gitFailure: Failure | null;
  commits: SessionCommits | null;
  commitsFailure: Failure | null;
}

type Tab = "files" | "conversation" | "checks" | "commits";
type View = "unified" | "split";

const reviewRefreshMilliseconds = 30_000;

let { workspace, reviewersPanel = true, initialTab = "files", onconversation }: Props = $props();

const { language, t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const name = $derived(workspace.selectedName);
const session = $derived(workspace.selected);
const sessionProject = $derived(session === null ? "" : session.project === "" ? t("session.noProject") : session.project);
const sessionTaskTitle = $derived(session === null ? "" : titleOf(session));
const reviewRead = daemonResource(() => readReview(name ?? ""), {
  online: () => workspace.online && name !== null,
  key: () => name ?? "",
  abandonAfter: readAbandonMilliseconds,
});
const load = $derived(
  reviewLoadOf({ named: name !== null, online: workspace.online, value: reviewRead.value, failure: reviewRead.failure }),
);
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
let replying = $state<string | null>(null);
let replyBody = $state("");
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
  replying = null;
  commitMessage = "";
  discarding = null;
  actionFailure = null;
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
  return {
    ok: true,
    value: {
      changes: changes.value,
      threads: threads.value,
      pullRequest,
      details: details.value,
      checks: checks.value,
      git: git.ok ? git.value : null,
      gitFailure: git.ok ? null : git.failure,
      commits: commits.ok ? commits.value : null,
      commitsFailure: commits.ok ? null : commits.failure,
    },
  };
}

async function runAction(action: () => Promise<Failure | null>, target: string, after: () => void = () => {}) {
  const outcome = await runSessionAction(target, action);
  if (outcome.status === "busy") {
    return;
  }
  await settleSessionAction(
    target,
    () => name ?? "",
    outcome.failure,
    () => reviewRead.reload(),
    (failure) => {
      actionFailure = failure;
    },
    after,
  );
}

function sendReply(target: string, threadId: string) {
  const body = replyBody.trim();
  if (body === "") {
    return;
  }
  void runAction(() => replyToThread(target, threadId, body, language), target, () => {
    replying = null;
    replyBody = "";
  });
}

function resolveThreadRequest(target: string, threadId: string) {
  void runAction(() => resolveThread(target, threadId, language), target);
}

function openRequest(target: string) {
  const title = openTitle.trim();
  if (title === "") {
    return;
  }
  void runAction(() => openPullRequest(target, title, language), target, () => {
    openTitle = "";
  });
}

function commitChanges(target: string) {
  const message = commitMessage.trim();
  if (message === "") {
    return;
  }
  void runAction(() => commitAll(target, message, language), target, () => {
    commitMessage = "";
  });
}

function pushChanges(target: string) {
  void runAction(() => pushBranch(target, language), target);
}

function discardChange(target: string, file: ChangedFile) {
  if (file.fingerprint === null) {
    return;
  }
  const fingerprint = file.fingerprint;
  void runAction(() => discardFile(target, file.path, fingerprint, language), target, () => {
    discarding = null;
  });
}

function askAgent(target: string, threads: ReviewThread[]) {
  const open = threads.filter((thread) => !thread.resolved);
  const lines = open.map((thread) => `- ${t("value.labelled", { label: threadPlace(thread), value: thread.comments[0]?.body ?? "" })}`);
  const text = [t("review.agentRequest"), ...lines].join("\n");
  void runAction(() => sendToAgent(target, text, language), target);
}

function fileLabel(file: ChangedFile): string {
  return file.oldPath === null ? file.path : t("review.rename", { from: file.oldPath, to: file.path });
}

function statusLabel(status: FileStatus): string {
  return t(`review.status.${status}`);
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

function ageText(createdAt: string): string {
  const age = ageOf(workspace.now, createdAt);
  if (age === null) {
    return "";
  }
  return age.unit === "now" ? t("review.age.now") : t(`review.age.${age.unit}`, { count: age.count });
}

function remarksText(count: number): string {
  return count === 1 ? t("review.reviewer.one") : t("review.reviewer.many", { count });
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

<Pane label={t("review.label")}>
  {#snippet header()}
    {#if !reviewersPanel && session !== null}
      <Crumb
        initials={session.project === "" ? undefined : projectMonogram(projectMarkOf(session.project, workspace.projects))}
        project={sessionProject}
        title={sessionTaskTitle}
      />
    {:else if load.state === "ready" && load.review.pullRequest !== null}
      {#if name !== null}
        <Text size="xs" tone="di" mono truncate>{name}</Text>
      {/if}
      <Text size="md" tone="fg" weight={600} mono>#{load.review.pullRequest.number}</Text>
      <Text size="md" tone="fg" weight={500} truncate>{load.review.details?.title ?? ""}</Text>
      <Chip tone={chipTone(load.review.pullRequest.checks)}>{t(`git.checksState.${load.review.pullRequest.checks}`)}</Chip>
    {:else}
      <Text as="h2" size="md" weight={600}>{t("review.title")}</Text>
      {#if name !== null}
        <Text size="xs" tone="di" mono truncate>{name}</Text>
      {/if}
    {/if}
    {#if changedFiles > 0}
      <Segmented
        label={t("conversation.views")}
        options={sessionViews}
        value={tab === "checks" ? "checks" : "changes"}
        onselect={(next) => {
          if (next === "conversation") {
            onconversation?.();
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
    {#snippet threadCard(thread: ReviewThread, indent: string)}
      <Stack paddingCss={indent}>
        <Card dense surface="raised" fid="review-thread-card">
          <Stack gap={2}>
            {#each thread.comments as comment, index (index)}
              <Stack direction="row" gap={2} align="center">
                <Text size="md" tone="fg" weight={500} truncate minWidth="min-content" title={comment.author}>{comment.author}</Text>
                <Text size="xs" tone="di" numeric wrap="nowrap" title={formatDateTime(language, comment.createdAt)}>{ageText(comment.createdAt)}</Text>
                {#if thread.resolved && index === 0}
                  <Chip tone="ok">{t("review.thread.resolved")}</Chip>
                {:else if index === 0}
                  <Chip tone="warn">{t("review.thread.open")}</Chip>
                {/if}
                {#if index === 0 && name !== null && !thread.resolved}
                  <Spacer />
                  <Button variant="ghost" size="sm" icon={Reply} iconSize={12} onclick={() => { replying = thread.id; replyBody = ""; actionFailure = null; }}>
                    {t("review.reply.open")}
                  </Button>
                  <Button variant="ghost" size="sm" icon={Check} iconSize={12} disabled={actionBusy} fid="review-thread-resolve" onclick={() => resolveThreadRequest(name, thread.id)}>
                    {t("review.thread.resolve")}
                  </Button>
                {/if}
              </Stack>
              <Text size="md" tone="tx" wrap="pre" loose>{comment.body}</Text>
            {/each}
            {#if name !== null && !thread.resolved && replying === thread.id}
              <Stack direction="row" gap={2} align="end">
                <TextField bind:value={replyBody} label={t("review.reply.label")} placeholder={t("review.reply.placeholder")} />
                <Button variant="primary" size="sm" disabled={actionBusy || replyBody.trim() === ""} onclick={() => sendReply(name, thread.id)}>
                  {t("review.reply.send")}
                </Button>
                <Button variant="ghost" size="sm" onclick={() => { replying = null; }}>{t("review.reply.cancel")}</Button>
              </Stack>
            {/if}
          </Stack>
        </Card>
      </Stack>
    {/snippet}
    {@const review = load.review}
    {@const changes = review.changes}
    {@const visible = visibleFiles}
    {@const current = selectedFile(visible, picked)}
    {@const currentLines = current === null ? [] : patchLines(current.patch)}
    {@const renderedLines = renderedNewLines(currentLines, !expanded, view === "split")}
    {@const currentThreads = current === null ? [] : review.threads.filter((thread) => thread.path === current.path)}
    {@const fileThreads = current === null ? [] : fileLevelThreads(review.threads, current.path, renderedLines)}
    {@const reviewers = reviewersOf(review.threads)}
    {#snippet prFooter()}
      {#if name !== null && review.pullRequest === null}
        <Button variant="accent" size="sm" icon={GitPullRequest} iconSize={13} disabled={actionBusy} keyshortcuts={launchShortcut} fid="review-open-pr" onclick={() => { openingPr = true; }}>
          {t("review.openPr.send")}
          <Stack direction="row" gapCss="var(--space-8)" align="center">
            <Kbd decorative fid="review-open-pr-ctrl">{launchKeys[0]}</Kbd>
            <Kbd decorative fid="review-open-pr-enter">{launchKeys[1]}</Kbd>
          </Stack>
        </Button>
      {/if}
    {/snippet}
    <Stack direction="column" grow relative>
      {#if reviewersPanel || changedFiles === 0 || filesOverlay}
      <Stack direction="row" gap={2} align="center" paddingCss="0 var(--space-16)" height="var(--space-40)" scrollX fid="review-tabs-bar">
        <Tabs
          variant="bar"
          id="review-tabs"
          label={t("review.tabsLabel")}
          tabs={[
            { id: "files", label: t("review.tab.files", { count: changes.totals.files }) },
            { id: "conversation", label: t("review.tab.conversation", { count: review.threads.length }) },
            { id: "checks", label: t("review.tab.checks", { count: review.checks.length }) },
            { id: "commits", label: t("review.tab.commits", { count: review.commits?.total ?? 0 }) },
          ]}
          active={tab}
          onselect={(value) => {
            tab = value;
          }}
        />
        {#if tab === "files" && filesOverlay}
          <Button variant="ghost" size="sm" onclick={() => { filesShown = !filesShown; }}>
            {filesShown ? t("review.files.hide") : t("review.files.show")}
          </Button>
        {/if}
        {#if reviewersPanel && tab === "files" && reviewersOverlay}
          <Button variant="ghost" size="sm" onclick={() => { reviewersShown = !reviewersShown; }}>
            {reviewersShown ? t("review.reviewers.hide") : t("review.reviewers.show")}
          </Button>
        {/if}
        <Spacer />
        {#if tab === "files"}
          <Stack direction="row" gap={1} align="center">
            <Kbd>{viewKeys.reviewNext}</Kbd><Kbd>{viewKeys.reviewPrevious}</Kbd>
            <Text size="xs" tone="di" wrap="nowrap">{t("review.nextFile")}</Text>
          </Stack>
        {/if}
      </Stack>
      <Separator />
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
                    {#if viewed.has(file.path) || file.status !== "modified"}
                      <Text size="xs" tone="di" wrap="nowrap">{viewed.has(file.path) ? "✓" : statusLabel(file.status)}</Text>
                    {/if}
                    {#if file.added > 0}
                      <Text size="xs" tone="ok" numeric>+{file.added}</Text>
                    {/if}
                    {#if file.removed > 0}
                      <Text size="xs" tone="err" numeric>−{file.removed}</Text>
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
                    <Text size="xs" tone="ok" numeric>+{changes.totals.added}</Text>
                  </Stack>
                  <Stack marginCss="0 0 0 var(--space-6)">
                    <Text size="xs" tone="err" numeric>−{changes.totals.removed}</Text>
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
                  <Button variant="primary" disabled={actionBusy || commitMessage.trim() === "" || changes.files.length === 0} onclick={() => commitChanges(name)}>
                    {t("review.git.commit")}
                  </Button>
                  <Button variant="outline" disabled={actionBusy || (review.git.pushed && review.git.ahead === 0)} onclick={() => pushChanges(name)}>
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
                      {t("value.labelled", {
                        label: t("git.checks"),
                        value: t(`git.checksState.${review.pullRequest.checks}`),
                      })}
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
          {@render threadCard(thread, "0")}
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
              <Stack direction="row" gap={1.5} align="center" paddingCss="0 var(--space-16)" minHeight="var(--space-40)" narrowWrap sunk>
                <Icon glyph={FileCode} size={14} tone="warn" />
                <Text size="sm" tone="fg" mono truncate title={fileLabel(current)}>{fileLabel(current)}</Text>
                <Text size="xs" tone="ok" numeric>+{current.added}</Text>
                <Text size="xs" tone="err" numeric>−{current.removed}</Text>
                <Text size="xs" tone="di" numeric wrap="nowrap">{t("review.position", { index: visible.indexOf(current) + 1, total: visible.length })}</Text>
                <Spacer />
                {#if name !== null && current.status === "modified" && current.fingerprint !== null}
                  {#if discarding === current.path}
                    <Button variant="danger" size="sm" disabled={actionBusy} onclick={() => discardChange(name, current)}>
                      {t("review.discard.confirm")}
                    </Button>
                    <Button variant="ghost" size="sm" onclick={() => { discarding = null; }}>
                      {t("review.discard.cancel")}
                    </Button>
                  {/if}
                {/if}
                <Button variant="outline" size="sm" loose iconBleed icon={Check} iconSize={12} pressed={viewed.has(current.path)} onclick={() => {
                  if (viewed.has(current.path)) {
                    viewed.delete(current.path);
                  } else {
                    viewed.add(current.path);
                  }
                }}>
                  {t("review.viewed")}
                </Button>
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
              </Stack>
              {#if discarding === current.path}
                <Stack direction="column" padding={2} paddingX={4}>
                  <Text size="xs" tone="err" wrap="words">{t("review.discard.warning")}</Text>
                </Stack>
              {/if}
              <Separator />
            {/if}
            <Stack direction="column" gap={2} padding={3} grow>
              {#if current === null}
                <Text size="md" tone="di">{t("review.selectFile")}</Text>
              {:else}
                {#each fileThreads as thread (thread.id)}
                  {@render threadCard(thread, "6px 0 8px")}
                {/each}
                {#if current.binary}
                  <Text size="md" tone="di">{t("review.binary")}</Text>
                {:else if current.patch === ""}
                  <Text size="md" tone="di">{t("review.noPatch")}</Text>
                {:else}
                  <DiffView lines={currentLines} variant="review" folded={!expanded} split={view === "split"}>
                    {#snippet afterLine(line)}
                      {#each threadsAt(currentThreads, current.path, line.newLine) as thread (thread.id)}
                        {@render threadCard(thread, "6px 16px 8px 104px")}
                      {/each}
                    {/snippet}
                  </DiffView>
                {/if}
                {#if current.truncated}
                  <Text size="xs" tone="warn">{t("review.truncatedFile")}</Text>
                {/if}
              {/if}
            </Stack>
            <Footer minHeight="var(--size-52)" paddingX={4} fid="review-footer">
              <Stack direction="row" gap={2} align="center" grow basisCss="var(--space-120)" minWidthCss="var(--size-140)">
                <Text size="sm" tone="mu" wrap="nowrap">
                  <Stack direction="row" gap={1} align="center" height="var(--size-16-67)" minWidthCss="0" fid="review-branch">
                    <Icon glyph={GitBranch} size={13} tone="mu" />
                    <Text size="caption" tone="mu" mono truncate minWidth="12ch" fid="review-branch-name">{readoutBranch(review.git, changes.head)}</Text>
                  </Stack>
                </Text>
                <Text tone="di" fid="review-arrow">→</Text>
                <Text size="caption" tone="di" mono truncate fid="review-base">{changes.base}</Text>
              </Stack>
              <Stack direction="row" gap={2} align="center" scrollX>
                {#if name !== null && current !== null && current.status === "modified" && current.fingerprint !== null && discarding !== current.path}
                  <Button variant="ghost" size="sm" icon={Undo2} iconSize={13} disabled={actionBusy} fid="review-discard" onclick={() => { discarding = current.path; }}>
                    {t("review.discard.file")}
                  </Button>
                {/if}
                <Button variant="outline" size="sm" icon={MessageSquare} iconSize={13} disabled={actionBusy || openThreadCount(review.threads) === 0} label={sendAgentLabel(review.threads)} fid="review-send-agent" onclick={() => askAgent(name, review.threads)}>
                  {t("review.sendAgent")}
                  <Stack direction="row" align="center" marginCss="0 0 0 var(--space-2)">
                    <Chip tone="warn" size="xs" fid="review-send-agent-count">{openThreadCount(review.threads)}</Chip>
                  </Stack>
                </Button>
                {@render prFooter()}
              </Stack>
            </Footer>
            {#if openingPr && name !== null && review.pullRequest === null}
              <Dialog title={t("review.openPr.dialogTitle")} closeLabel={t("review.openPr.close")} onclose={() => { openingPr = false; }}>
                <TextField bind:value={openTitle} label={t("review.openPr.label")} placeholder={t("review.openPr.placeholder")} />
                {#snippet footer()}
                  <Button variant="ghost" onclick={() => { openingPr = false; }}>{t("review.openPr.cancel")}</Button>
                  <Button variant="primary" disabled={actionBusy || openTitle.trim() === ""} onclick={() => { openingPr = false; openRequest(name); }}>
                    {t("review.openPr.send")}
                  </Button>
                {/snippet}
              </Dialog>
            {/if}
          </Stack>
          {#if reviewersPanel && (!reviewersOverlay || reviewersShown)}
          <SidePanel label={t("review.reviewers.label")} overlay={reviewersOverlay}>
            <Stack direction="column" gap={0}>
              <Stack paddingCss="0 0 var(--space-6)">
                <Text size="xs" tone="di" weight={500}>{t("review.reviewers.label")}</Text>
              </Stack>
              <Stack direction="column" gap={4}>
                {#if reviewers.length === 0}
                  <Text size="sm" tone="di">{t("review.reviewers.none")}</Text>
                {/if}
                {#each reviewers as reviewer (reviewer.author)}
                  <Stack direction="row" gap={2} align="center">
                    <Monogram letter={agentInitial(reviewer.author)} size="sm" tone="avatar" />
                    <Stack direction="column">
                      <Text size="sm" tone="fg" weight={500} truncate>{reviewer.author}</Text>
                      <Text size="xs" tone="di" truncate>{remarksText(reviewer.remarks)}, {ageText(reviewer.latest)}</Text>
                    </Stack>
                  </Stack>
                {/each}
              </Stack>
            </Stack>
          </SidePanel>
          {/if}
      </Stack>
    {/if}
    </TabPanel>
      </Stack>
    </Stack>
    </Stack>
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
