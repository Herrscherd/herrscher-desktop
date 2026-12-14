<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, type DataColumn, DataTable, Notice, Segmented, Spacer, Stack, Text } from "../lib/ui";
import { loadSessionRows, loadWorktrees } from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import type { Session } from "../model/sessions";
import { clockOfDay } from "../model/time";
import {
  groupByRepo,
  type WorktreeFilter,
  type WorktreeRow,
  type WorktreeState,
  worktreeKey,
  worktreeMatches,
  worktreeState,
} from "../model/worktrees";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let worktrees = $state<Listing<WorktreeRow> | null>(null);
let sessions = $state<Listing<Session> | null>(null);
let lastRead = $state<number | null>(null);
let filters = $state<Record<string, WorktreeFilter>>({});
const startRead = latestRequests();

const stateTone: Record<WorktreeState, "neutral" | "warn" | "err" | "info"> = {
  clean: "neutral",
  dirty: "warn",
  contained: "info",
  missing: "err",
  broken: "err",
};

const repos = $derived(worktrees?.ok ? groupByRepo(worktrees.items) : []);
const usedCount = $derived(worktrees?.ok ? worktrees.items.filter((worktree) => worktree.session !== null).length : 0);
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
  { key: "branch", label: t("worktrees.col.branch"), width: "38%", compactWidth: "100%" },
  { key: "session", label: t("worktrees.col.session"), width: "30%", hideWhenCompact: true },
  { key: "state", label: t("worktrees.col.state"), width: "180px", hideWhenCompact: true },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadList();
    });
  }
});

async function loadList() {
  await applyLatest(
    startRead,
    () => Promise.all([loadWorktrees(language), loadSessionRows(language)]),
    ([nextWorktrees, nextSessions]) => {
      worktrees = nextWorktrees;
      sessions = nextSessions;
      if (nextWorktrees.ok) {
        lastRead = Date.now();
      }
    },
  );
}
</script>

{#snippet stateChip(worktree: WorktreeRow)}
  <Chip tone={stateTone[worktreeState(worktree)]}>{t(`worktrees.state.${worktreeState(worktree)}`)}</Chip>
{/snippet}

{#snippet cell(worktree: WorktreeRow, key: string, compact: boolean)}
  {#if key === "branch"}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="fg" mono truncate>{worktree.branch === "" ? worktree.path : worktree.branch}</Text>
      {#if worktree.branch !== ""}
        <Text size="xs" tone="di" mono truncate>{worktree.path}</Text>
      {/if}
      {#if worktree.base !== ""}
        <Text size="xs" tone="di">{t("worktrees.base", { base: worktree.base })}</Text>
      {/if}
      {#if compact}
        {@render stateChip(worktree)}
      {/if}
    </Stack>
  {:else if key === "session"}
    {#if worktree.session === null}
      <Text size="sm" tone="mu" truncate>{t("worktrees.noSession")}</Text>
    {:else}
      {@const session = sessionsByName.get(worktree.session)}
      <Stack direction="column" gap={1}>
        <Text size="sm" tone="mu" truncate>{session?.task || worktree.session}</Text>
        <Text size="xs" tone="di" truncate>{t("worktrees.session", { session: worktree.session })}</Text>
      </Stack>
    {/if}
  {:else}
    {@render stateChip(worktree)}
  {/if}
{/snippet}

<Stack direction="column" gap={4} maxWidth={840} center paddingCss="0 min(40px, 5vw)">
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg">{t("worktrees.title")}</Text>
    <Text size="md" tone="mu" width="min(560px, 100%)">{t("worktrees.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("worktrees.stale")} />
  {/if}
  {#if lastRead !== null}
    <Text size="xs" tone="di" numeric>{t("worktrees.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
  {/if}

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

