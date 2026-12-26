<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { ArrowUp, Button, Card, Chip, GitCommit, GitPullRequest, Notice, Spacer, Stack, SvgMark, Text, TextField } from "../lib/ui";
import gitMark from "../lib/ui/git-mark.svg?raw";
import { loadCommits } from "../model/commits";
import { daemonResource, readAbandonMilliseconds } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { fileCountKey, fileStatusLetter, fileStatusTone, loadChangesSummary } from "../model/review";
import { isSessionBusy, runSessionAction, settleSessionAction } from "../model/sessionAction";
import { commitAll, loadSessionGit, markPullRequestReady, pushBranch } from "../model/sessionGit";
import ChangeCounts from "./ChangeCounts.svelte";

interface PullRequestSummary {
  number: number;
  draft: boolean;
}

interface Props {
  name: string;
  pr: PullRequestSummary | null;
  daemonOnline: boolean;
}

let { name, pr, daemonOnline }: Props = $props();

const { language, t } = useLocale();
let composing = $state(false);
let confirmingReady = $state(false);
let message = $state("");
let failure = $state<Failure | null>(null);

const refreshMilliseconds = 30_000;
const busy = $derived(isSessionBusy(name));
const readOptions = {
  online: () => daemonOnline,
  key: () => name,
  abandonAfter: readAbandonMilliseconds,
};
const gitRead = daemonResource(() => loadSessionGit(name, language), readOptions);
const commitsRead = daemonResource(() => loadCommits(name, language), readOptions);
const changesRead = daemonResource(() => loadChangesSummary(name, language), readOptions);
const reads = [gitRead, commitsRead, changesRead];
const git = $derived(gitRead.value);
const commits = $derived(commitsRead.value);
const changes = $derived(changesRead.value);
const readFailure = $derived(gitRead.failure ?? commitsRead.failure ?? changesRead.failure);
const stale = $derived(reads.some((read) => read.stale));
const shownFailure = $derived(failure ?? readFailure);
const pushed = $derived(git?.pushed === true && git.ahead === 0);
const nothingToCommit = $derived(changes === null || changes.totals.files === 0);

$effect(() => {
  void name;
  composing = false;
  confirmingReady = false;
  message = "";
  failure = null;
});

$effect(() => {
  const stops = reads.map((read) => read.refreshEvery(refreshMilliseconds));
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
});

function reloadAll(): Promise<void> {
  return Promise.all(reads.map((read) => read.reload())).then(() => undefined);
}

async function act(action: () => Promise<Failure | null>): Promise<boolean> {
  const target = name;
  const outcome = await runSessionAction(target, action);
  if (outcome.status === "busy") {
    return false;
  }
  const showFailure = (next: Failure | null) => {
    failure = next;
  };
  await settleSessionAction(target, () => name, outcome.failure, reloadAll, showFailure);
  return outcome.failure === null;
}

async function commit(): Promise<void> {
  const text = message.trim();
  if (text === "") {
    return;
  }
  if (await act(() => commitAll(name, text, language))) {
    message = "";
    composing = false;
  }
}

async function confirmReady(): Promise<void> {
  if (await act(() => markPullRequestReady(name, language))) {
    confirmingReady = false;
  }
}
</script>

<Stack direction="column" gapCss="var(--space-14)">
  <Stack direction="column" gap={2} fid="session-git">
    <Stack direction="row" gap={2} align="center">
      <SvgMark svg={gitMark} size={13} label={t("panel.tabGit")} />
      <Text size="sm" tone="fg" mono truncate>{git?.branch ?? ""}</Text>
      <Spacer />
      {#if git !== null}
        <Text size="xs" tone="di">{t("review.git.base", { base: git.base })}</Text>
      {/if}
    </Stack>
    <Stack direction="row" gap={2} align="center">
      {#if git !== null && git.ahead > 0}
        <Chip icon={ArrowUp} iconSize={11}>{t("panel.ahead", { count: git.ahead })}</Chip>
      {/if}
      {#if commits !== null}
        <Chip icon={GitCommit} iconSize={11}>{commits.total === 1 ? t("panel.commitOne") : t("panel.commitCount", { count: commits.total })}</Chip>
      {/if}
      {#if pr !== null}
        <Chip tone="ok" icon={GitPullRequest} iconSize={11}>#{pr.number}{pr.draft ? ` ${t("panel.draftWord")}` : ""}</Chip>
      {/if}
    </Stack>
  </Stack>
  {#if changes !== null}
    <Card bare paddingCss="var(--space-4) 0">
      <Stack direction="row" gap={2} align="center" paddingCss="var(--space-4) var(--space-10)">
        <Stack grow>
          <Text size="xs" tone="di" weight={500} truncate>{t("panel.changed")}, {t(fileCountKey(changes.totals.files), { files: changes.totals.files })}</Text>
        </Stack>
        <ChangeCounts added={changes.totals.added} removed={changes.totals.removed} />
      </Stack>
      {#each changes.files as file (file.path)}
        <Stack direction="row" gap={2} align="center" height="var(--size-26)" paddingCss="0 var(--space-10)">
          <Text size="xs" mono width="var(--size-10)" tone={fileStatusTone(file.status)}>{fileStatusLetter(file.status)}</Text>
          <Stack grow>
            <Text fontSize="var(--fs-11-5)" tone="title" mono truncate title={file.path}>{file.path}</Text>
          </Stack>
          <ChangeCounts added={file.added} removed={file.removed} />
        </Stack>
      {/each}
    </Card>
  {/if}
  <Stack direction="row" gap={2}>
    <Button variant="outline" size="sm" grow icon={GitCommit} iconSize={13} disabled={busy || nothingToCommit} onclick={() => (composing = !composing)}>
      {t("panel.commitAction")}
    </Button>
    <Button variant="outline" size="sm" grow icon={ArrowUp} iconSize={13} disabled={busy || git === null || pushed} onclick={() => void act(() => pushBranch(name, language))}>
      {t("review.git.push")}
    </Button>
    <Button variant="accent" size="sm" grow icon={GitPullRequest} iconSize={13} disabled={busy || pr === null || !pr.draft} onclick={() => (confirmingReady = true)}>
      {t("panel.readyAction")}
    </Button>
  </Stack>
  {#if confirmingReady}
    <Stack direction="row" gap={2} justify="center">
      <Button variant="accent" size="sm" disabled={busy} onclick={() => void confirmReady()}>
        {t("panel.readyConfirm")}
      </Button>
      <Button variant="ghost" size="sm" disabled={busy} onclick={() => (confirmingReady = false)}>
        {t("panel.cancelAction")}
      </Button>
    </Stack>
  {/if}
  {#if composing}
    <TextField label={t("review.git.message")} placeholder={t("review.git.messagePlaceholder")} bind:value={message} compact />
    <Button variant="primary" size="sm" disabled={busy || message.trim() === ""} onclick={() => void commit()}>
      {t("review.git.commit")}
    </Button>
  {/if}
  {#if stale}
    <Notice lead={t("daemon.stale")} />
  {/if}
  {#if shownFailure !== null}
    <Notice lead={failureLead(shownFailure, t)} detail={failureDetail(shownFailure, t)} />
  {/if}
</Stack>
