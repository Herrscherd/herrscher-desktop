<script lang="ts">
import { untrack } from "svelte";
import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Dot, GitBranch, Icon, Notice, Segmented, Spacer, Stack, Stage, Text } from "../lib/ui";
import { removeWorktrees } from "../model/cleanup";
import { loadBranches, loadSessionRows, loadWorktrees } from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import { failureOf } from "../model/reviewActions";
import type { Session } from "../model/sessions";
import { clockOfDay } from "../model/time";
import {
  type BranchList,
  branchProjects,
  cleanupKey,
  groupByRepo,
  mergedWorktrees,
  summarizeBranches,
  type WorktreeFilter,
  type WorktreeRow,
  type WorktreeState,
  worktreeKey,
  worktreeMatches,
  worktreeRemoveArgv,
  worktreeResumeArgv,
  worktreeState,
} from "../model/worktrees";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let worktrees = $state<Listing<WorktreeRow> | null>(null);
let sessions = $state<Listing<Session> | null>(null);
let branches = $state<Reading<BranchList>[] | null>(null);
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
const branchSummary = $derived(summarizeBranches(branches?.flatMap((reading) => (reading.ok ? [reading.value] : [])) ?? []));
const branchFailures = $derived(branches?.flatMap((reading) => (reading.ok ? [] : [reading.failure])) ?? []);
const sessionsByName = $derived.by(() => {
  const byName = new Map<string, Session>();
  if (sessions?.ok) {
    for (const session of sessions.items) {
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
  { key: "branch", label: t("worktrees.col.branch") },
  { key: "session", label: t("worktrees.col.session"), width: "140px", hideWhenCompact: true },
  { key: "state", label: t("worktrees.col.state"), width: "190px", hideWhenCompact: true },
  { key: "actions", label: "", width: "196px", align: "end", hideWhenCompact: true },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadList();
    });
  }
});

async function run(argv: string[]): Promise<CommandOutcome> {
  busy = true;
  const outcome = await runCommand(argv, language);
  busy = false;
  return outcome;
}

async function removeOne(worktree: WorktreeRow) {
  const argv = worktreeRemoveArgv(worktree, false);
  if (argv === null) {
    return;
  }
  confirmRemove = null;
  const failure = failureOf(await run(argv));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await loadList();
}

async function resumeOne(worktree: WorktreeRow) {
  const argv = worktreeResumeArgv(worktree);
  if (argv === null) {
    return;
  }
  const failure = failureOf(await run(argv));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await loadList();
}

async function cleanMerged() {
  confirmCleanup = false;
  const failures = await removeWorktrees(merged, cleanupLock, async (argv) => failureOf(await runCommand(argv, language)));
  if (failures === null) {
    return;
  }
  actionFailures = failures;
  await loadList();
}

async function readAll() {
  const nextWorktrees = await loadWorktrees(language);
  const projects = nextWorktrees.ok ? branchProjects(nextWorktrees.items) : [];
  const [nextSessions, nextBranches] = await Promise.all([
    loadSessionRows(language),
    Promise.all(projects.map((project) => loadBranches(language, project))),
  ]);
  return { nextWorktrees, nextSessions, nextBranches };
}

async function loadList() {
  await applyLatest(startRead, readAll, ({ nextWorktrees, nextSessions, nextBranches }) => {
    worktrees = nextWorktrees;
    sessions = nextSessions;
    branches = nextBranches;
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
    <Dot tone={dotTone[worktreeState(worktree)]} />
    {#if worktree.merged === true}
      <Icon glyph={GitBranch} size={13} tone="mu" />
    {/if}
    <Text size="sm" tone="fg" mono truncate>{worktree.branch === "" ? worktree.path : worktree.branch}</Text>
  </Stack>
{/snippet}

{#snippet actionCell(worktree: WorktreeRow)}
  <Stack direction="row" gap={1} align="center" justify="end">
    {#if worktree.session !== null}
      <Button variant="ghost" size="sm" width={90} disabled={working} onclick={() => resumeOne(worktree)}>{t("worktrees.resume")}</Button>
    {/if}
    {#if confirmRemove === worktreeKey(worktree)}
      <Button variant="danger" size="sm" width={90} disabled={working} onclick={() => removeOne(worktree)}>{t("worktrees.removeConfirm")}</Button>
    {:else}
      <Button variant="ghost" size="sm" width={90} disabled={working || worktreeRemoveArgv(worktree, false) === null} onclick={() => { confirmRemove = worktreeKey(worktree); }}>{t("worktrees.remove")}</Button>
    {/if}
  </Stack>
{/snippet}

{#snippet cell(worktree: WorktreeRow, key: string, compact: boolean)}
  {#if key === "branch"}
    <Stack direction="column" gap={1}>
      {@render branchName(worktree)}
      {#if worktree.branch !== ""}
        <Text size="xs" tone="di" mono truncate>{worktree.path}</Text>
      {/if}
      {#if worktree.base !== ""}
        <Text size="xs" tone="di">{t("worktrees.base", { base: worktree.base })}</Text>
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

<Stage width={840} gap={16}>
<Stack direction="column" gap={4} paddingCss="0 clamp(16px, 4vw, 40px)">
  <Stack direction="row" gap={3} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="lg" weight={600} tone="fg">{t("worktrees.title")}</Text>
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
  {#if lastRead !== null}
    <Text size="xs" tone="di" numeric>{t("worktrees.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
  {/if}
  {#each actionFailures as entry (entry.key)}
    <Notice lead={t(`failure.${entry.failure.code}`)} detail={entry.failure.detail === "" ? t("daemon.noDetail") : entry.failure.detail} />
  {/each}

  {#if worktrees === null}
    <Text tone="di">{daemonOnline ? t("worktrees.loading") : t("worktrees.offline")}</Text>
  {:else if !worktrees.ok}
    <Notice
      lead={t(`failure.${worktrees.failure.code}`)}
      detail={worktrees.failure.detail === "" ? t("daemon.noDetail") : worktrees.failure.detail}
    />
  {:else if worktrees.items.length === 0}
    <Text tone="di">{t("worktrees.none")}</Text>
  {:else}
    <Stack direction="row" gap={3}>
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di" weight={500}>{t("worktrees.stat.count")}</Text>
          <Text size="kpi" weight={600} numeric>{worktrees.items.length}</Text>
          <Text size="xs" tone="di" numeric>{t("worktrees.stat.used", { count: usedCount })}</Text>
        </Stack>
      </Card>
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di" weight={500}>{t("worktrees.stat.branches")}</Text>
          {#if branches === null}
            <Text size="sm" tone="di">{t("worktrees.branches.loading")}</Text>
          {:else if branches.length === 0}
            <Text size="sm" tone="di">{t("worktrees.branches.none")}</Text>
          {:else}
            <Text size="kpi" weight={600} numeric>{branchSummary.count}</Text>
            <Text size="xs" tone="di" numeric>{t("worktrees.branches.inWorktree", { count: branchSummary.inWorktree })}</Text>
          {/if}
          {#each branchFailures as failure, index (index)}
            <Notice lead={t(`failure.${failure.code}`)} detail={failure.detail === "" ? t("daemon.noDetail") : failure.detail} />
          {/each}
        </Stack>
      </Card>
    </Stack>
    <Stack direction="column" gap={3}>
      {#each repos as repo (repo.repo)}
        {@const filter = filters[repo.repo] ?? "all"}
        {@const visible = repo.rows.filter((worktree) => worktreeMatches(worktree, filter))}
        <Card label={repo.repo}>
          {#snippet header()}
            <Stack direction="row" gap={3} align="center">
              <Text size="md" weight={500} tone="fg" truncate>{repo.repo}</Text>
              <Spacer />
              <Segmented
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
              {cell}
            />
          {/if}
        </Card>
      {/each}
    </Stack>
  {/if}
</Stack>
</Stage>
