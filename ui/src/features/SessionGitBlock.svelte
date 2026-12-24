<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, GitBranch, Icon, Notice, Spacer, Stack, Text, TextField } from "../lib/ui";
import { loadCommits, type SessionCommits } from "../model/commits";
import { daemonResource, readAbandonMilliseconds, refreshEvery } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { fileCountKey, fileStatusLetter, loadChangesSummary, type ReviewChanges } from "../model/review";
import { isSessionBusy, runSessionAction, settleSessionAction } from "../model/sessionAction";
import { commitAll, loadSessionGit, markPullRequestReady, pushBranch, type SessionGit } from "../model/sessionGit";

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
const reads = daemonResource(
  async () => {
    const [gitReading, commitsReading, changesReading] = await Promise.all([
      loadSessionGit(name, language),
      loadCommits(name, language),
      loadChangesSummary(name, language),
    ]);
    return {
      ok: true,
      value: {
        git: gitReading.ok ? gitReading.value : null,
        commits: commitsReading.ok ? commitsReading.value : null,
        changes: changesReading.ok ? changesReading.value : null,
      },
    };
  },
  { online: () => daemonOnline, key: () => name, abandonAfter: readAbandonMilliseconds },
);
const git = $derived<SessionGit | null>(reads.value?.git ?? null);
const commits = $derived<SessionCommits | null>(reads.value?.commits ?? null);
const changes = $derived<ReviewChanges | null>(reads.value?.changes ?? null);
const pushed = $derived(git?.pushed === true && git.ahead === 0);
const nothingToCommit = $derived(changes === null || changes.totals.files === 0);

$effect(() => {
  void name;
  composing = false;
  confirmingReady = false;
  failure = null;
});

$effect(() => refreshEvery(reads, refreshMilliseconds));

async function act(action: () => Promise<Failure | null>): Promise<boolean> {
  const target = name;
  const outcome = await runSessionAction(target, action);
  if (outcome.status === "busy") {
    return false;
  }
  const showFailure = (next: Failure | null) => {
    failure = next;
  };
  await settleSessionAction(target, () => name, outcome.failure, () => reads.reload(), showFailure);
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
      <Icon glyph={GitBranch} size={12} tone="mu" />
      <Text size="sm" mono truncate>{git?.branch ?? ""}</Text>
      <Spacer />
      {#if git !== null}
        <Text size="xs" tone="di">{t("review.git.base", { base: git.base })}</Text>
      {/if}
    </Stack>
    {#if git === null}
      <Text size="sm" tone="warn">{t("review.git.unavailable")}</Text>
    {/if}
    <Stack direction="row" gap={2} align="center">
      {#if git !== null && git.ahead > 0}
        <Chip tone="warn">{t("panel.ahead", { count: git.ahead })}</Chip>
      {/if}
      {#if commits !== null}
        <Chip>{commits.total === 1 ? t("panel.commitOne") : t("panel.commitCount", { count: commits.total })}</Chip>
      {/if}
      {#if pr !== null}
        <Chip tone="ok">#{pr.number}{pr.draft ? ` ${t("panel.draftWord")}` : ""}</Chip>
      {/if}
    </Stack>
  </Stack>
  {#if changes !== null}
    <Card flush>
      <Stack direction="row" gap={2} align="center" paddingCss="var(--space-4) 0">
        <Text size="xs" weight={500}>{t("panel.changed")}, {t(fileCountKey(changes.totals.files), { files: changes.totals.files })}</Text>
        <Spacer />
        <Text size="xs" tone="sage" numeric>+{changes.totals.added}</Text>
        <Text size="xs" tone="err" numeric>−{changes.totals.removed}</Text>
      </Stack>
      {#each changes.files as file (file.path)}
        <Stack direction="row" gap={2} align="center" paddingCss="var(--space-5) 0">
          <Text size="xs" mono tone="di">{fileStatusLetter(file.status)}</Text>
          <Text size="xs" mono truncate>{file.path}</Text>
          <Spacer />
          <Text size="xs" tone="sage" numeric>+{file.added}</Text>
          <Text size="xs" tone="err" numeric>−{file.removed}</Text>
        </Stack>
      {/each}
    </Card>
  {/if}
  <Stack direction="row" gap={2}>
    <Stack direction="row" grow justify="center">
      <Button variant="outline" size="sm" disabled={busy || nothingToCommit} onclick={() => (composing = !composing)}>
        {t("panel.commitAction")}
      </Button>
    </Stack>
    <Stack direction="row" grow justify="center">
      <Button variant="outline" size="sm" disabled={busy || git === null || pushed} onclick={() => void act(() => pushBranch(name, language))}>
        {t("review.git.push")}
      </Button>
    </Stack>
    <Stack direction="row" grow justify="center">
      <Button variant="accent" size="sm" disabled={busy || pr === null || !pr.draft} onclick={() => (confirmingReady = true)}>
        {t("panel.readyAction")}
      </Button>
    </Stack>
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
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
</Stack>
