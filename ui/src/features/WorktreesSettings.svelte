<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, type DataColumn, DataTable, Notice, Segmented, Spacer, Stack, Text } from "../lib/ui";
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

const ruleKeys = ["base", "branch", "afterMerge", "push", "forbidden"] as const;

const repos = $derived(worktrees?.ok ? groupByRepo(worktrees.items) : []);
const usedCount = $derived(worktrees?.ok ? worktrees.items.filter((worktree) => worktree.session !== null).length : 0);
const mergedCount = $derived(worktrees?.ok ? worktrees.items.filter((worktree) => worktree.merged === true).length : 0);
const sessionsByPath = $derived.by(() => {
  const byPath = new Map<string, Session>();
  if (sessions?.ok) {
    for (const session of sessions.items) {
      if (session.status !== "archived" && session.worktree !== "") {
        byPath.set(session.worktree, session);
      }
    }
  }
  return byPath;
});
const filterOptions = $derived<{ value: WorktreeFilter; label: string }[]>([
  { value: "all", label: t("worktrees.filter.all") },
  { value: "used", label: t("worktrees.filter.used") },
  { value: "merged", label: t("worktrees.filter.merged") },
]);
const columns = $derived<DataColumn[]>([
  { key: "branch", label: t("worktrees.col.branch") },
  { key: "session", label: t("worktrees.col.session"), width: "25%" },
  { key: "state", label: t("worktrees.col.state"), width: "180px" },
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

{#snippet cell(worktree: WorktreeRow, key: string)}
  {#if key === "branch"}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="fg" mono truncate>{worktree.branch === "" ? worktree.path : worktree.branch}</Text>
      {#if worktree.branch !== ""}
        <Text size="xs" tone="di" mono truncate>{worktree.path}</Text>
      {/if}
      {#if worktree.base !== ""}
        <Text size="xs" tone="di">{t("worktrees.base", { base: worktree.base })}</Text>
      {/if}
    </Stack>
  {:else if key === "session"}
    {#if worktree.session === null}
      <Text size="sm" tone="mu" truncate>{t("worktrees.noSession")}</Text>
    {:else}
      {@const session = sessionsByPath.get(worktree.path)}
      <Stack direction="column" gap={1}>
        <Text size="sm" tone="mu" truncate>{session?.task || worktree.session}</Text>
        <Text size="xs" tone="di" truncate>{t("worktrees.session", { session: worktree.session })}</Text>
      </Stack>
    {/if}
  {:else}
    <Chip tone={stateTone[worktreeState(worktree)]}>{t(`worktrees.state.${worktreeState(worktree)}`)}</Chip>
  {/if}
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={4} align="start">
    <Stack direction="column" gap={1}>
      <Text as="h2" size="md" weight={600}>{t("worktrees.title")}</Text>
      <Text size="sm" tone="di">{t("worktrees.intro")}</Text>
    </Stack>
    <Spacer />
    <Button variant="outline" size="sm" disabled>{t("worktrees.clean", { count: mergedCount })}</Button>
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
          <Text size="xs" tone="di">{t("worktrees.stat.count")}</Text>
          <Text size="md" weight={600} numeric>{worktrees.items.length}</Text>
          <Text size="xs" tone="di" numeric>{t("worktrees.stat.used", { count: usedCount })}</Text>
        </Stack>
      </Card>
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di">{t("worktrees.stat.disk")}</Text>
          <Text size="md" weight={600} numeric>-</Text>
          <Text size="xs" tone="di">{t("worktrees.notExposed")}</Text>
        </Stack>
      </Card>
      <Card>
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di">{t("worktrees.stat.localBranches")}</Text>
          <Text size="md" weight={600} numeric>-</Text>
          <Text size="xs" tone="di">{t("worktrees.notExposed")}</Text>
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
              <Text weight={500} tone="fg" mono truncate>{repo.repo}</Text>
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
              rowKey={(worktree) => worktree.path}
              {cell}
            />
          {/if}
        </Card>
      {/each}
    </Stack>
    <Stack direction="column" gap={2}>
      <Text as="h3" size="sm" weight={500} tone="mu">{t("worktrees.rules.heading")}</Text>
      <Card>
        <Stack direction="column" gap={3}>
          {#each ruleKeys as rule (rule)}
            <Stack direction="row" gap={3} align="center">
              <Stack direction="column" gap={1}>
                <Text size="sm" tone="fg" weight={500}>{t(`worktrees.rules.${rule}.title`)}</Text>
                <Text size="xs" tone="di">{t(`worktrees.rules.${rule}.desc`)}</Text>
              </Stack>
              <Spacer />
              <Text size="xs" tone="di">{t("worktrees.notExposed")}</Text>
            </Stack>
          {/each}
        </Stack>
      </Card>
    </Stack>
  {/if}
</Stack>
