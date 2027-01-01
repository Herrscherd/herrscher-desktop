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
  CodeGlyph,
  Columns2,
  Crumb,
  Dialog,
  DiffView,
  FileCode,
  FileText,
  Folder,
  FoldVertical,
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
  PanelLeft,
  PanelRight,
  panelElementId,
  RefreshCw,
  Rows3,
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
import { truncationNotice } from "../model/commits";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { sessionBadge } from "../model/groups";
import { collapsesSidebar, fitsSingleColumn, overlaysPanel } from "../model/layout";
import { type ListboxMoveAction, moveActive, reviewKeyAction } from "../model/listbox";
import type { ChecksState } from "../model/pr";
import type { LineNote } from "../model/preReview";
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
  firstChangedNewLine,
  patchLines,
  readoutBranch,
  renderedNewLines,
  selectedFile,
  visibleFolderRows,
} from "../model/review";
import { approvePullRequest, commentLine, commentSessionLine, loadFilePlace, mergePullRequest, openPullRequest, replyToLocalThread, replyToThread, requestAgentReview, requestChanges, resolveLocalThread, resolveThread, sendToAgent } from "../model/reviewActions";
import { reviewLoadOf } from "../model/reviewLoad";
import { readReview } from "../model/reviewReading";
import {
  anchoredAt,
  anchoredToFile,
  messageCount,
  openThreadCount,
  type ReviewThread,
  threadPlace,
} from "../model/reviewThreads";
import type { ScreenActions } from "../model/screenActions.svelte";
import { isSessionBusy, runSessionAction, settleSessionAction } from "../model/sessionAction";
import { discardFile } from "../model/sessionGit";
import { titleOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import PreReviewBlock from "./PreReviewBlock.svelte";
import ReviewCommentDialog from "./ReviewCommentDialog.svelte";
import ReviewDecision from "./ReviewDecision.svelte";
import ReviewNoteCard from "./ReviewNoteCard.svelte";
import ReviewPanel from "./ReviewPanel.svelte";
import ReviewThreadCard from "./ReviewThreadCard.svelte";
import SessionGitBlock from "./SessionGitBlock.svelte";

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
const reviewRead = daemonResource(() => readReview(name ?? "", reviewersPanel, language), {
  online: () => workspace.online && name !== null,
  key: () => `${reviewersPanel ? "revue" : "changes"} ${name ?? ""}`,
  abandonAfter: readAbandonMilliseconds,
});
const load = $derived(
  reviewLoadOf({ named: name !== null, online: workspace.online, value: reviewRead.value, failure: reviewRead.failure }),
);
const pullRequest = $derived(load.state === "ready" ? load.review.pullRequest : null);
const reviewSubject = $derived(`${name ?? ""} ${pullRequest?.number ?? ""}`);
const reviewedHead = $derived(load.state === "ready" ? load.review.reviewedHead : null);
const headLock = $derived(
  pullRequest?.state === "open" && reviewedHead?.kind === "locked" ? reviewedHead.lock : null,
);
const requestTitle = $derived(load.state === "ready" ? (load.review.details?.title ?? "") : "");
const changedFiles = $derived(load.state === "ready" ? load.review.changes.totals.files : 0);
const openThreads = $derived(load.state === "ready" ? openThreadCount(load.review.threads) : 0);
const notes = $derived(load.state === "ready" ? load.review.changes.notes : []);
const commentedPaths = $derived(
  new Set(
    load.state === "ready"
      ? [...load.review.threads.filter((thread) => !thread.resolved), ...notes].map(({ path }) => path)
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
let discarding = $state<string | null>(null);
let openingPr = $state(false);
let sharingWork = $state(false);
let commenting = $state<{ start: number | null } | null>(null);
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
const singleColumn = $derived(!reviewersPanel && fitsSingleColumn(viewportWidth));
const filesCoverDiff = $derived(singleColumn && filesShown && tab === "files");
const reviewersOverlay = $derived(overlaysPanel(viewportWidth));
const fileList = new ListboxState();
const visibleFolders = $derived(load.state === "ready" ? visibleFolderRows(load.review.changes.files, query) : []);
const visibleFiles = $derived(visibleFolders.flatMap((group) => group.files.map((row) => row.file)));
const activeFile = $derived(selectedFile(visibleFiles, picked));
const activePatch = $derived(activeFile?.patch ?? "");
const currentLines = $derived(patchLines(activePatch));
const commentStart = $derived(firstChangedNewLine(currentLines));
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
  discarding = null;
  sharingWork = false;
  commenting = null;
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
    reviewGit: () => {
      sharingWork = true;
    },
    ...(file !== null && commentStart !== null && {
      reviewComment: () => startComment(commentStart),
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
  const reply = pullRequest === null ? replyToLocalThread : replyToThread;
  void runAction((target) => reply(target, threadId, body, language), after);
}

function resolveThreadRequest(threadId: string) {
  const resolve = pullRequest === null ? resolveLocalThread : resolveThread;
  void runAction((target) => resolve(target, threadId, language));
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

function startComment(start: number | null) {
  actionFailure = null;
  commenting = { start };
}

function sendLineComment(path: string, line: number, body: string) {
  const comment = pullRequest === null ? commentSessionLine : commentLine;
  void runAction((target) => comment(target, path, line, body, language), () => {
    commenting = null;
  });
}

function closeWorkSharing() {
  sharingWork = false;
  onchanged();
  void reviewRead.reload();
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
  const lines = open.map((thread) => `- ${t("value.labelled", { label: threadPlace(thread), value: thread.comments[0]?.body ?? "" })}`);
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
    dialogOpen: openingPr || sharingWork || commenting !== null,
    canOpenPullRequest: name !== null && load.review.pullRequest === null,
    canComment: commentStart !== null,
  });
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "launch") {
    openingPr = true;
    return;
  }
  if (action === "comment") {
    startComment(commentStart);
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

{#snippet nextFileHint()}
  <Stack direction="row" gap={1} align="center">
    <Stack direction="row" gapCss="var(--space-6)" align="center">
      <Kbd>{viewKeys.reviewNext}</Kbd><Kbd>{viewKeys.reviewPrevious}</Kbd>
    </Stack>
    <Text size="xs" tone="di" wrap="nowrap">{t("review.nextFile")}</Text>
  </Stack>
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
      {#if pullRequest.state === "open" && reviewedHead !== null}
        {#key reviewSubject}
          <ReviewDecision
            {agents}
            head={reviewedHead}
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
      <Stack direction="row" align="center" marginCss="0 0 0 var(--space-8)">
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
      </Stack>
      {#if tab === "files"}
        <Spacer />
        {#if !filesOverlay}
          {@render nextFileHint()}
          <Stack direction="row" gap={1} align="center" marginCss="0 0 0 var(--space-6)">
            <Kbd>{viewKeys.reviewComment}</Kbd>
            <Text size="xs" tone="di" wrap="nowrap">{t("review.comment.hint")}</Text>
          </Stack>
          <Stack direction="row" align="center" marginCss="0 var(--space-4)">
            <Separator orientation="vertical" length={18} />
          </Stack>
        {/if}
        <IconButton glyph={Columns2} label={t("review.view.split")} active={view === "split"} onclick={() => { view = "split"; }} />
        <IconButton glyph={Rows3} label={t("review.view.unified")} active={view === "unified"} onclick={() => { view = "unified"; }} />
      {/if}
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
    {#if reviewersPanel && headLock !== null}
      <Stack direction="row" gap={3} align="center" paddingCss="var(--space-8) var(--space-8) var(--space-8) var(--space-16)" underlined fid="review-head-lock">
        <Icon glyph={CircleAlert} size={14} tone="warn" />
        <Stack grow minWidthCss="0">
          <Text size="sm" tone="tx" wrap="words">{t(`review.head.${headLock}`)}</Text>
        </Stack>
        <Button variant="outline" size="sm" icon={RefreshCw} iconSize={12} disabled={reviewRead.pending || !workspace.online} onclick={() => void reviewRead.reload()}>
          {t("review.head.reload")}
        </Button>
      </Stack>
    {/if}
    {#snippet threadCard(thread: ReviewThread, indent: string, resolvable: boolean)}
      <Stack paddingCss={indent}>
        <ReviewThreadCard
          {thread}
          {agents}
          personName={workspace.person?.name ?? ""}
          {resolvable}
          now={workspace.now}
          busy={actionBusy}
          onreply={(body, after) => sendReply(thread.id, body, after)}
          onresolve={() => resolveThreadRequest(thread.id)}
          onfix={() => askAgent([thread])}
        />
      </Stack>
    {/snippet}
    {#snippet noteCard(note: LineNote, indent: string)}
      <Stack paddingCss={indent}>
        <ReviewNoteCard {note} {agents} now={workspace.now} />
      </Stack>
    {/snippet}
    {@const review = load.review}
    {@const changes = review.changes}
    {@const branch = readoutBranch(review.git, changes.head)}
    {@const visible = visibleFiles}
    {@const current = selectedFile(visible, picked)}
    {@const renderedLines = renderedNewLines(currentLines, !expanded, view === "split")}
    {@const currentThreads = current === null ? [] : review.threads.filter((thread) => thread.path === current.path)}
    {@const fileThreads = current === null ? [] : anchoredToFile(review.threads, current.path, renderedLines)}
    {@const fileNotes = current === null ? [] : anchoredToFile(notes, current.path, renderedLines)}
    {#snippet diffNote(message: string, tone: "di" | "warn")}
      <Stack padding={3}>
        <Text size="md" {tone}>{message}</Text>
      </Stack>
    {/snippet}
    <Stack direction="column" grow relative>
      {#if reviewersPanel || changedFiles === 0 || filesOverlay}
      <Stack direction="row" gap={2} align="center" paddingCss="0 var(--space-16)" height="var(--space-40)" minHeight="var(--space-40)" underlined fid="review-tabs-bar">
        {#if !reviewersPanel && tab === "files" && filesOverlay}
          <IconButton glyph={PanelLeft} size="sm" label={filesShown ? t("review.files.hide") : t("review.files.show")} active={filesShown} expanded={filesShown} onclick={() => { filesShown = !filesShown; }} />
        {/if}
        <Stack direction="row" align="center" scrollX={singleColumn}>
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
        </Stack>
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
        {#if tab === "files" && changedFiles > 0 && !singleColumn && !(reviewersPanel && reviewersOverlay)}
          <Stack direction="row" align="center" marginCss={reviewersPanel ? "0 0 0 var(--space-10)" : undefined}>
            {@render nextFileHint()}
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
              <Icon glyph={Folder} size={13} tone="di" />
              <Text size="caption" tone="tx" mono truncate>{folder}</Text>
            </Stack>
          {/if}
          {#each shown as { file, index } (file.path)}
            <ListboxOption id={optionId(index)} {index} selected={current?.path === file.path} row onchoose={() => chooseFile(file.path)}>
              <Stack direction="row" gap={2} align="center" grow minWidthCss="0" paddingCss={folder === "" ? undefined : "0 0 0 var(--space-14)"}>
                    <Icon glyph={file.path.endsWith(".md") ? FileText : FileCode} size={13} tone={file.path.endsWith(".md") ? "sage" : "warn"} />
                    <Stack grow minWidthCss="0">
                      <Text size="caption" tone="tx" mono truncate title={fileLabel(file)}>{baseNameOf(file.path)}</Text>
                    </Stack>
                    {#if commentedPaths.has(file.path)}
                      <Icon glyph={MessageSquare} size={11} tone="warn-soft" />
                    {/if}
                    {#if viewed.has(file.path)}
                      <Icon glyph={Check} size={11} tone="di" label={t("review.viewed")} />
                    {:else if file.status !== "modified"}
                      <Text size="xs" tone="di" wrap="nowrap">{statusLabel(file.status)}</Text>
                    {/if}
                    {#if file.added > 0}
                      <Stack marginCss="0 0 0 var(--space-6)">
                        <Text size="xs" tone="sage" numeric>+{file.added}</Text>
                      </Stack>
                    {/if}
                    {#if file.removed > 0}
                      <Stack marginCss="0 0 0 var(--space-6)">
                        <Text size="xs" tone="ci-failed" numeric>−{file.removed}</Text>
                      </Stack>
                    {/if}
                  </Stack>
                </ListboxOption>
          {/each}
          {/snippet}
          {#snippet listNote(message: string, tone: "di" | "warn")}
            <Stack paddingCss="var(--space-4) var(--space-12)">
              <Text size="xs" {tone} wrap="words">{message}</Text>
            </Stack>
          {/snippet}
          <Sidebar label={t("review.filesLabel")} width={264} wide={filesCoverDiff} footPadding="var(--space-12)" sunk>
            {#snippet header()}
              <Stack direction="column" grow>
                <Stack paddingCss="var(--space-10) 0 var(--space-6)">
                  <SearchField bind:value={query} label={t("review.searchLabel")} placeholder={t("review.search")} iconSize={13} />
                </Stack>
                <Stack direction="row" align="center" paddingCss="var(--space-4) var(--space-12) var(--space-6)" marginCss="0 calc(var(--space-8) * -1)" gapCss="normal" fid="review-counters">
                  <Text size="xs" tone="di" weight={500} wrap="nowrap">{t(fileCountKey(changes.totals.files), { files: changes.totals.files })}, {t(commentCountKey(openThreads + notes.length), { count: openThreads + notes.length })}</Text>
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
            {#if changes.truncated}
              {@render listNote(t("review.truncated"), "warn")}
            {/if}
            {#if changes.files.length > 0 && visible.length === 0}
              {@render listNote(t("review.noMatch"), "di")}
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
              <PreReviewBlock
                preReview={changes.preReview}
                checks={review.pullRequest === null ? null : { state: review.pullRequest.checks, mark: checksTone(review.pullRequest.checks) }}
                {openThreads}
              />
            {/snippet}
          </Sidebar>
      {/if}
      {#if !filesCoverDiff}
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
              <Stack direction="row" gap={2} align="center" paddingCss={singleColumn ? "var(--space-6) var(--space-16)" : "0 var(--space-16)"} minHeight="var(--space-40)" narrowWrap sunk underlined>
                <Icon glyph={FileCode} size={14} tone="warn" />
                <Text size="sm" tone="fg" mono truncate title={fileLabel(current)}>{fileLabel(current)}</Text>
                <Stack direction="row" gapCss={reviewersPanel ? "var(--space-4)" : "var(--space-14)"} align="center" marginCss={reviewersPanel ? undefined : "0 0 0 var(--space-6)"}>
                  <Text size="xs" tone="sage" numeric>+{current.added}</Text>
                  <Text size="xs" tone="ci-failed" numeric>−{current.removed}</Text>
                </Stack>
                {#if reviewersPanel}
                  <Text size="xs" tone="di" wrap="nowrap">{t("review.position", { index: visible.indexOf(current) + 1, total: visible.length })}</Text>
                {/if}
                <Spacer />
                {#if discardable(current) && discarding === current.path}
                  <Button variant="danger" size="sm" disabled={actionBusy} onclick={() => discardChange(current.path, current.fingerprint)}>
                    {t("review.discard.confirm")}
                  </Button>
                  <Button variant="ghost" size="sm" onclick={() => { discarding = null; }}>
                    {t("review.discard.cancel")}
                  </Button>
                {/if}
                {#if !reviewersPanel}
                  <Button variant="ghost" size="sm" icon={FoldVertical} iconSize={12} onclick={() => { expanded = !expanded; }}>
                    {expanded ? t("review.collapseAll") : t("review.expandAll")}
                  </Button>
                {/if}
                {#if registry.viewScreen(editorView) !== null}
                  <Button variant="ghost" size="sm" icon={CodeGlyph} iconSize={12} title={t("review.openInEditor")} onclick={() => void openInEditor(current.path)}>
                    {reviewersPanel ? t("review.openInEditor") : t("review.open")}
                  </Button>
                {/if}
                <Button variant="outline" size="sm" icon={Check} iconSize={12} pressed={viewed.has(current.path)} onclick={() => {
                  if (viewed.has(current.path)) {
                    viewed.delete(current.path);
                  } else {
                    viewed.add(current.path);
                  }
                }}>
                  {t("review.viewed")}
                </Button>
              </Stack>
              {#if discarding === current.path}
                <Stack direction="column" padding={2} paddingX={4}>
                  <Text size="xs" tone="err" wrap="words">{t("review.discard.warning")}</Text>
                </Stack>
              {/if}
            {/if}
            <Stack direction="column" grow>
              {#if current === null}
                {@render diffNote(t(changes.files.length === 0 ? "review.none" : "review.selectFile"), "di")}
              {:else}
                {#each fileNotes as note, index (index)}
                  {@render noteCard(note, "var(--space-6) var(--space-16) var(--space-8)")}
                {/each}
                {#each fileThreads as thread (thread.id)}
                  {@render threadCard(thread, "var(--space-6) var(--space-16) var(--space-8)", false)}
                {/each}
                {#if current.binary}
                  {@render diffNote(t("review.binary"), "di")}
                {:else if current.patch === ""}
                  {@render diffNote(t("review.noPatch"), "di")}
                {:else}
                  <Stack direction="column" paddingCss="var(--space-4) 0 var(--space-12)" grow>
                    <DiffView lines={currentLines} path={current.path} variant="review" folded={!expanded} split={view === "split"} linePick={{ label: (line) => t("review.comment.at", { line }), onpick: startComment }}>
                      {#snippet afterLine(line)}
                        {#each anchoredAt(notes, current.path, line.newLine) as note, index (index)}
                          {@render noteCard(note, "var(--space-6) var(--space-16) var(--space-8) 104px")}
                        {/each}
                        {#each anchoredAt(currentThreads, current.path, line.newLine) as thread (thread.id)}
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
              <Footer minHeight="var(--size-52)" paddingX={4} paddingY={singleColumn ? 2 : 0} fid="review-footer">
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
            {#key reviewSubject}
              <ReviewPanel
                threads={review.threads}
                pullRequest={review.pullRequest}
                approval={review.approval}
                head={review.reviewedHead}
                {agents}
                {session}
                sessionState={session === null ? null : sessionBadge(session, workspace.signalsOf(session.name)).kind}
                personName={workspace.person?.name ?? ""}
                now={workspace.now}
                busy={actionBusy}
                overlay={reviewersOverlay}
                onmerge={mergeRequest}
              />
            {/key}
          {/if}
      </Stack>
    {/if}
    </TabPanel>
      </Stack>
      {/if}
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
    {#if commenting !== null && current !== null}
      <ReviewCommentDialog
        path={current.path}
        lines={currentLines}
        start={commenting.start}
        busy={actionBusy}
        failure={actionFailure}
        onsend={(line, body) => sendLineComment(current.path, line, body)}
        onclose={() => { commenting = null; actionFailure = null; }}
      />
    {/if}
    {#if sharingWork && name !== null}
      <Dialog title={t("review.git.title")} closeLabel={t("review.git.close")} onclose={closeWorkSharing}>
        <SessionGitBlock {name} pr={pullRequest} daemonOnline={workspace.online} />
      </Dialog>
    {/if}
    {#if actionFailure !== null && commenting === null}
      <Stack padding={3}>
        <Notice
          lead={failureLead(actionFailure, t)}
          detail={failureDetail(actionFailure, t)}
        />
      </Stack>
    {/if}
  {/if}
</Pane>
