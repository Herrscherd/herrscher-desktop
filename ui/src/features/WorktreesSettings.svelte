<script lang="ts">
import { untrack } from "svelte";
import { type CommandOutcome, type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Badge, Button, Card, Chip, type DataColumn, DataTable, Dot, GitBranch, Icon, IconButton, Notice, Play, Segmented, Stack, Text, X } from "../lib/ui";
import { wordInitials } from "../model/agents";
import { whileBusy } from "../model/busy";
import { removeWorktrees } from "../model/cleanup";
import { loadSessionRows, loadWorktrees } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import { type Session, type SessionListing, skippedNoticeOf } from "../model/sessions";
import {
  cleanupKey,
  groupByRepo,
  mergedWorktrees,
  repoShortName,
  type WorktreeFilter,
  type WorktreeRow,
  type WorktreeState,
  worktreeKey,
  worktreeMatches,
  worktreeRemoveCall,
  worktreeResumeCall,
  worktreeState,
} from "../model/worktrees";
import { sendCall, type VerbCall } from "../verbs/call";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let worktrees = $state<Listing<WorktreeRow> | null>(null);
let sessions = $state<Reading<SessionListing> | null>(null);
const skippedNotice = $derived(skippedNoticeOf(sessions?.ok ? sessions.value.skipped : 0));
let lastRead = $state<number | null>(null);
let filters = $state<Record<string, WorktreeFilter>>({});
let confirmRemove = $state<string | null>(null);
let confirmCleanup = $state(false);
let actionFailures = $state<{ key: string; failure: Failure }[]>([]);
let busy = $state(false);
const cleanupLock = $state({ held: false });
const startRead = latestRequests();

const stateTone: Record<WorktreeState, "neutral" | "warn" | "err" | "info"> = {
  clean: "neutral",
  dirty: "warn",
  contained: "info",
  missing: "err",
  broken: "err",
};

const dotTone: Record<WorktreeState, "ok" | "warn" | "err" | "idle"> = {
  clean: "idle",
  dirty: "warn",
  contained: "ok",
  missing: "err",
  broken: "err",
};

const working = $derived(busy || cleanupLock.held);
const repos = $derived(worktrees?.ok ? groupByRepo(worktrees.items) : []);
const usedCount = $derived(worktrees?.ok ? worktrees.items.filter((worktree) => worktree.session !== null).length : 0);
const merged = $derived(worktrees?.ok ? mergedWorktrees(worktrees.items) : []);
const sessionsByName = $derived.by(() => {
  const byName = new Map<string, Session>();
  if (sessions?.ok) {
    for (const session of sessions.value.sessions) {
      byName.set(session.name, session);
    }
  }
  return byName;
});
const filterOptions = $derived<{ value: WorktreeFilter; label: string }[]>([
  { value: "all", label: t("worktrees.filter.all") },
  { value: "used", label: t("worktrees.filter.used") },
  { value: "merged", label: t("worktrees.filter.merged") },
]);
const columns = $derived<DataColumn[]>([
  { key: "branch", label: t("worktrees.col.branch"), width: "35%" },
  { key: "session", label: t("worktrees.col.session"), width: "25%", hideWhenCompact: true },
  { key: "state", label: t("worktrees.col.state"), width: "15%", hideWhenCompact: true },
  { key: "actions", label: "", width: "25%", align: "end", hideWhenCompact: true },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadList();
    });
  }
});

function run(call: VerbCall): Promise<CommandOutcome> {
  return whileBusy(
    (value) => {
      busy = value;
    },
    () => sendCall(call, language),
  );
}

async function removeOne(worktree: WorktreeRow) {
  const call = worktreeRemoveCall(worktree, false);
  if (call === null) {
    return;
  }
  confirmRemove = null;
  const failure = outcomeFailure(await run(call));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await loadList();
}

async function resumeOne(worktree: WorktreeRow) {
  const call = worktreeResumeCall(worktree);
  if (call === null) {
    return;
  }
  const failure = outcomeFailure(await run(call));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await loadList();
}

async function cleanMerged() {
  confirmCleanup = false;
  const failures = await removeWorktrees(merged, cleanupLock, async (call) => outcomeFailure(await sendCall(call, language)));
  if (failures === null) {
    return;
  }
  actionFailures = failures;
  await loadList();
}

async function readAll() {
  const [nextWorktrees, nextSessions] = await Promise.all([loadWorktrees(language), loadSessionRows(language)]);
  return { nextWorktrees, nextSessions };
}

async function loadList() {
  await applyLatest(startRead, readAll, ({ nextWorktrees, nextSessions }) => {
    worktrees = nextWorktrees;
    sessions = nextSessions;
    if (nextWorktrees.ok) {
      lastRead = Date.now();
    }
  });
}
</script>

{#snippet stateChip(worktree: WorktreeRow)}
  <Chip tone={stateTone[worktreeState(worktree)]}>{t(`worktrees.state.${worktreeState(worktree)}`)}</Chip>
{/snippet}

{#snippet sessionCell(worktree: WorktreeRow)}
  {#if worktree.session === null}
    <Text size="sm" tone="mu" truncate>{t("worktrees.noSession")}</Text>
  {:else}
    {@const session = sessionsByName.get(worktree.session)}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="mu" truncate>{session?.task || worktree.session}</Text>
      <Text size="xs" tone="di" truncate>{t("worktrees.session", { session: worktree.session })}</Text>
    </Stack>
  {/if}
{/snippet}

{#snippet branchName(worktree: WorktreeRow)}
  <Stack direction="row" gap={2} align="center">
    <Stack basisCss="var(--space-14)" align="center">
      {#if worktree.merged === true}
        <Icon glyph={GitBranch} size={13} tone="mu" />
      {:else}
        <Dot tone={dotTone[worktreeState(worktree)]} />
      {/if}
    </Stack>
    <Text size="sm" tone="fg" mono truncate>{worktree.branch === "" ? worktree.path : worktree.branch}</Text>
  </Stack>
{/snippet}

{#snippet actionCell(worktree: WorktreeRow)}
  <Stack direction="row" gap={1} align="center" justify="end">
    {#if confirmRemove === worktreeKey(worktree)}
      <Button variant="danger" size="sm" width={90} disabled={working} onclick={() => removeOne(worktree)}>{t("worktrees.removeConfirm")}</Button>
    {:else}
      {#if worktree.session !== null}
        <IconButton glyph={Play} label={t("worktrees.resume")} size="sm" disabled={working} onclick={() => resumeOne(worktree)} />
      {/if}
      <IconButton glyph={X} label={t("worktrees.remove")} size="sm" disabled={working || worktreeRemoveCall(worktree, false) === null} onclick={() => { confirmRemove = worktreeKey(worktree); }} />
    {/if}
  </Stack>
{/snippet}

{#snippet cell(worktree: WorktreeRow, key: string, compact: boolean)}
  {#if key === "branch"}
    <Stack direction="column" gap={compact ? 1 : 0}>
      {@render branchName(worktree)}
      {#if worktree.branch !== ""}
        <Stack paddingCss="0 0 0 var(--space-22)">
          <Text size="xs" tone="di" mono truncate>{worktree.path}</Text>
        </Stack>
      {/if}
      {#if compact}
        {@render sessionCell(worktree)}
        {@render stateChip(worktree)}
        {@render actionCell(worktree)}
      {/if}
    </Stack>
  {:else if key === "session"}
    {@render sessionCell(worktree)}
  {:else if key === "actions"}
    {@render actionCell(worktree)}
  {:else}
    {@render stateChip(worktree)}
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={3} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("worktrees.title")}</Text>
      <Text size="md" tone="mu" width="min(560px, 100%)">{t("worktrees.intro")}</Text>
    </Stack>
    {#if merged.length > 0}
      {#if confirmCleanup}
        <Button variant="danger" size="sm" disabled={working} onclick={cleanMerged}>{t("worktrees.cleanupConfirm")}</Button>
      {:else}
        <Button variant="outline" size="sm" disabled={working} onclick={() => { confirmCleanup = true; }}>{t(cleanupKey(merged.length), { count: merged.length })}</Button>
      {/if}
    {/if}
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("worktrees.stale")} />
  {/if}
  {#if skippedNotice !== null}
    <Notice lead={t(skippedNotice.key, skippedNotice.params)} />
  {/if}
  {#each actionFailures as entry (entry.key)}
    <Notice lead={failureLead(entry.failure, t)} detail={failureDetail(entry.failure, t)} />
  {/each}

  {#if worktrees === null}
    <Text tone="di">{daemonOnline ? t("worktrees.loading") : t("worktrees.offline")}</Text>
  {:else if !worktrees.ok}
    <Notice
      lead={failureLead(worktrees.failure, t)}
      detail={failureDetail(worktrees.failure, t)}
    />
  {:else if worktrees.items.length === 0}
    <Text tone="di">{t("worktrees.none")}</Text>
  {:else}
    <Stack direction="column" gap={3}>
      <Stack direction="row" gap={3}>
        <Stack basisCss="calc((100% - var(--space-24)) / 3)">
          <Card bare>
            <Stack direction="column" gap={1} paddingCss="var(--space-10) var(--space-14)">
              <Text size="xs" tone="di" weight={500}>{t("worktrees.stat.count")}</Text>
              <Stack direction="row" gap={2} align="center">
                <Text size="sm" tone="di" numeric>{worktrees.items.length}</Text>
                <Text size="sm" tone="di" numeric>{t("worktrees.stat.used", { count: usedCount })}</Text>
              </Stack>
            </Stack>
          </Card>
        </Stack>
      </Stack>
      <Stack direction="column" gap={3}>
        {#each repos as repo (repo.repo)}
          {@const filter = filters[repo.repo] ?? "all"}
          {@const visible = repo.rows.filter((worktree) => worktreeMatches(worktree, filter))}
          <Card label={repo.repo} bare>
            {#snippet header()}
              <Stack direction="row" gap={2} align="center" grow>
                <Badge text={wordInitials(repoShortName(repo.repo))} size={14} fontSize="var(--fs-8)" />
                <Stack grow>
                  <Text size="md" weight={500} tone="fg" truncate>{repoShortName(repo.repo)}</Text>
                </Stack>
                <Segmented
                  boxedLabels
                  label={t("worktrees.filter.label")}
                  options={filterOptions}
                  value={filter}
                  onselect={(next) => {
                    filters[repo.repo] = next;
                  }}
                />
              </Stack>
            {/snippet}
            {#if visible.length === 0}
              <Text size="sm" tone="di">{t("worktrees.filter.none")}</Text>
            {:else}
              <DataTable
                label={t("worktrees.tableLabel", { repo: repo.repo })}
                {columns}
                rows={visible}
                rowKey={worktreeKey}
                compactMaxWidth={640}
                rowHeight={38}
                {cell}
              />
            {/if}
          </Card>
        {/each}
      </Stack>
    </Stack>
  {/if}
</Stack>
