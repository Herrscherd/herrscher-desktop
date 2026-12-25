<script lang="ts">
import { tick } from "svelte";
import { type CommandOutcome, type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Badge, Button, Card, Check, Chip, type DataColumn, DataTable, Dot, GitBranch, Icon, IconButton, Notice, Play, Segmented, Stack, Text, useLayer, X } from "../lib/ui";
import { wordInitials } from "../model/agents";
import { whileBusy } from "../model/busy";
import { removeWorktrees } from "../model/cleanup";
import { loadSessionRows, loadWorktrees } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { type Session, skippedNoticeOf } from "../model/sessions";
import {
  cleanupKey,
  groupByRepo,
  mergedWorktrees,
  repoShortName,
  type WorktreeFilter,
  type WorktreeRow,
  type WorktreeState,
  worktreeDeletable,
  worktreeDeleteCall,
  worktreeKey,
  worktreeMatches,
  worktreeResumeCall,
  worktreeState,
  worktreeTarget,
} from "../model/worktrees";
import { callFailure, sendCall, type VerbCall } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const worktrees = daemonResource(() => loadWorktrees(language).then(readingOfListing), { online: () => daemonOnline });
const sessions = daemonResource(() => loadSessionRows(language), { online: () => daemonOnline });
const skippedNotice = $derived(skippedNoticeOf(sessions.value?.skipped ?? 0));
let filters = $state<Record<string, WorktreeFilter>>({});
let confirmRemove = $state<string | null>(null);
let confirmCleanup = $state(false);
let confirmElement = $state<HTMLButtonElement | undefined>();
let removeTrigger: HTMLElement | null = null;
let actionFailures = $state<{ key: string; failure: Failure }[]>([]);
let busy = $state(false);
const cleanupLock = $state({ held: false });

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
const rows = $derived(worktrees.value ?? []);
const repos = $derived(groupByRepo(rows));
const usedCount = $derived(rows.filter((worktree) => worktree.session !== null).length);
const sessionsByName = $derived.by(() => {
  const byName = new Map<string, Session>();
  for (const session of sessions.value?.sessions ?? []) {
    byName.set(session.name, session);
  }
  return byName;
});
const merged = $derived(mergedWorktrees(rows, sessionsByName));
const cleanupNotice = $derived(confirmCleanup ? t("worktrees.cleanupWhat") : null);
const filterOptions = $derived<{ value: WorktreeFilter; label: string }[]>([
  { value: "all", label: t("worktrees.filter.all") },
  { value: "used", label: t("worktrees.filter.used") },
  { value: "merged", label: t("worktrees.filter.merged") },
]);
const columns = $derived<DataColumn[]>([
  { key: "branch", label: t("worktrees.col.branch") },
  { key: "session", label: t("worktrees.col.session"), width: "27%", hideWhenCompact: true },
  { key: "state", label: t("worktrees.col.state"), width: "var(--size-210)", hideWhenCompact: true },
  { key: "actions", label: "", width: "var(--size-84)", align: "end", hideWhenCompact: true },
]);

function run(call: VerbCall): Promise<CommandOutcome> {
  return whileBusy(
    (value) => {
      busy = value;
    },
    () => sendCall(call, language),
  );
}

async function askRemoval(worktree: WorktreeRow) {
  removeTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  confirmRemove = worktreeKey(worktree);
  await tick();
  confirmElement?.focus();
}

function cancelRemoval(): boolean {
  if (confirmRemove === null) {
    return false;
  }
  confirmRemove = null;
  return true;
}

useLayer(() => confirmRemove !== null, { dismiss: cancelRemoval, fallback: () => removeTrigger });

async function removeOne(worktree: WorktreeRow) {
  confirmRemove = null;
  const failure = outcomeFailure(await run(worktreeDeleteCall(worktree)));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await reloadAll();
}

async function resumeOne(worktree: WorktreeRow) {
  const call = worktreeResumeCall(worktree);
  if (call === null) {
    return;
  }
  const failure = outcomeFailure(await run(call));
  actionFailures = failure === null ? [] : [{ key: worktreeKey(worktree), failure }];
  await reloadAll();
}

async function cleanMerged() {
  confirmCleanup = false;
  const failures = await removeWorktrees(merged, cleanupLock, (call) => callFailure(call, language));
  if (failures === null) {
    return;
  }
  actionFailures = failures;
  await reloadAll();
}

async function reloadAll() {
  await Promise.all([worktrees.reload(), sessions.reload()]);
}
</script>

{#snippet stateChip(worktree: WorktreeRow)}
  <Chip tone={stateTone[worktreeState(worktree)]}>{t(`worktrees.state.${worktreeState(worktree)}`)}</Chip>
{/snippet}

{#snippet sessionCell(worktree: WorktreeRow)}
  {#if worktree.session === null}
    <Text size="sm" tone="mu" truncate>{t("worktrees.noSession")}</Text>
  {:else}
    {@const task = sessionsByName.get(worktree.session)?.task ?? ""}
    <Text size="sm" tone="mu" truncate title={worktree.session}>{task === "" ? worktree.session : task}</Text>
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
    <Text size="sm" tone="fg" mono truncate>{worktreeTarget(worktree)}</Text>
  </Stack>
{/snippet}

{#snippet actionCell(worktree: WorktreeRow)}
  <Stack direction="row" gap={1} align="center" justify="end">
    {#if confirmRemove === worktreeKey(worktree)}
      <IconButton bind:element={confirmElement} glyph={Check} label={t("worktrees.removeConfirm", { target: worktreeTarget(worktree) })} variant="send" size="sm" glyphSize={14} strokeWidth={2.25} disabled={working} onclick={() => removeOne(worktree)} />
    {:else}
      {#if worktree.session !== null}
        <IconButton glyph={Play} label={t("worktrees.resume")} size="sm" disabled={working} onclick={() => resumeOne(worktree)} />
      {/if}
      {#if worktreeDeletable(worktree, sessionsByName)}
        <IconButton glyph={X} label={t("worktrees.remove", { target: worktreeTarget(worktree) })} size="sm" disabled={working} onclick={() => askRemoval(worktree)} />
      {/if}
    {/if}
  </Stack>
{/snippet}

{#snippet cell(worktree: WorktreeRow, key: string, compact: boolean)}
  {#if key === "branch"}
    <Stack direction="column" gap={compact ? 1 : 0}>
      {@render branchName(worktree)}
      {#if confirmRemove === worktreeKey(worktree)}
        <Stack paddingCss="0 0 0 var(--space-22)">
          <Text size="xs" tone="mu" role="status">{t("worktrees.removeWhat")}</Text>
        </Stack>
      {:else if worktree.branch !== ""}
        <Stack paddingCss="0 0 0 var(--space-22)">
          <Text size="xs" tone="di" mono truncate>{worktree.path}</Text>
        </Stack>
      {/if}
      {#if compact}
        <Stack direction="column" gap={1} paddingCss="0 0 0 var(--space-22)">
          {@render sessionCell(worktree)}
          <Stack direction="row" gap={2} align="center" justify="between">
            {@render stateChip(worktree)}
            {@render actionCell(worktree)}
          </Stack>
        </Stack>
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

<SettingsPage title={t("worktrees.title")} description={t("worktrees.intro")}>
  {#snippet actions()}
    {#if merged.length > 0}
      {#if confirmCleanup}
        <Button variant="danger" size="sm" disabled={working} onclick={cleanMerged}>{t("worktrees.cleanupConfirm")}</Button>
      {:else}
        <Button variant="outline" size="sm" disabled={working} onclick={() => { confirmCleanup = true; }}>{t(cleanupKey(merged.length), { count: merged.length })}</Button>
      {/if}
    {/if}
  {/snippet}
  {#if worktrees.stale}
    <Notice lead={t("daemon.stale")} />
  {/if}
  {#if skippedNotice !== null}
    <Notice lead={t(skippedNotice.key, skippedNotice.params)} />
  {/if}
  {#each actionFailures as entry (entry.key)}
    <Notice lead={failureLead(entry.failure, t)} detail={failureDetail(entry.failure, t)} />
  {/each}

  <DaemonSection
    resource={worktrees}
    loadingKey="worktrees.loading"
    offlineKey="worktrees.offline"
    emptyKey="worktrees.none"
    isEmpty={(items) => items.length === 0}
  >
    {#snippet content()}
    <SettingsSection title={t("worktrees.list")} hint={t("worktrees.stat", { total: rows.length, used: usedCount })}>
      {#if cleanupNotice !== null}
        <Text size="sm" tone="mu" role="status">{cleanupNotice}</Text>
      {/if}
      <Stack direction="column" gapCss="var(--space-12)">
        {#each repos as repo (repo.repo)}
          {@const filter = filters[repo.repo] ?? "all"}
          {@const visible = repo.rows.filter((worktree) => worktreeMatches(worktree, filter))}
          <Card label={repo.repo} bare clip>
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
              <Stack paddingCss="var(--space-10) var(--space-14)">
                <Text size="sm" tone="di">{t("worktrees.filter.none")}</Text>
              </Stack>
            {:else}
              <DataTable
                fid="worktrees-table"
                label={t("worktrees.tableLabel", { repo: repo.repo })}
                {columns}
                rows={visible}
                rowKey={worktreeKey}
                compactMaxWidth={640}
                rowHeight={52}
                {cell}
              />
            {/if}
          </Card>
        {/each}
      </Stack>
    </SettingsSection>
    {/snippet}
  </DaemonSection>
</SettingsPage>
