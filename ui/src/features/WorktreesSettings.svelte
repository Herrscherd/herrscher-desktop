<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, CodeGlyph, DashedNote, type DataColumn, DataTable, Dot, GitMerge, Icon, IconButton, Kpi, Notice, Reveal, Segmented, SquareTerminal, Stack, Text, TrashGlyph } from "../lib/ui";
import { removeWorktrees } from "../model/cleanup";
import { loadProjectBranches, loadSessionRows, loadWorktrees } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { openInEditor } from "../model/editor";
import { failureDetail, failureLead } from "../model/failure";
import { formatDiskSize } from "../model/format";
import { pluralForm } from "../model/plural";
import { projectMarkOf } from "../model/projects";
import { isPullRequestOpen, type Session, skippedNoticeOf } from "../model/sessions";
import { openTerminal } from "../model/surfaceCommands";
import { sinceText } from "../model/time";
import {
  branchFigures,
  mergedWorktrees,
  projectOfRepo,
  releasedWorktrees,
  repoShortName,
  resumesHere,
  type WorktreeFilter,
  type WorktreeRow,
  type WorktreeState,
  worktreeDraft,
  worktreeFigures,
  worktreeKey,
  worktreeLocation,
  worktreeMatches,
  worktreeRepos,
  worktreeState,
  worktreeTarget,
} from "../model/worktrees";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import type { SettingsPageProps } from "./settingsPageProps";
import WorktreeRemovalDialog from "./WorktreeRemovalDialog.svelte";
import WorktreeRepoPicker from "./WorktreeRepoPicker.svelte";
import WorktreeRulesCard from "./WorktreeRulesCard.svelte";

interface Removal {
  rows: WorktreeRow[];
  merged: boolean;
}

interface Problem {
  key: string;
  lead: string;
  detail: string | undefined;
}

let { daemonOnline, ondraft, onterminal }: Pick<SettingsPageProps, "daemonOnline" | "ondraft" | "onterminal"> = $props();

const { language, t } = useLocale();
const online = () => daemonOnline;
const worktrees = daemonResource(() => loadWorktrees(language).then(readingOfListing), { online });
const sessions = daemonResource(() => loadSessionRows(language), { online });
const projectBranches = daemonResource(() => loadProjectBranches(language), { online });

let filter = $state<WorktreeFilter>("all");
let chosenRepo = $state<string | null>(null);
let removal = $state<Removal | null>(null);
let problems = $state<Problem[]>([]);
const removalLock = $state({ held: false });

const stateTone = {
  clean: "neutral",
  dirty: "warn",
  merged: "strong",
  pull: "neutral",
  unpushed: "neutral",
  missing: "err",
  broken: "err",
} as const satisfies Record<WorktreeState["kind"], string>;

const columns: DataColumn[] = [
  { key: "branch", label: t("worktrees.col.branch"), width: "35%" },
  { key: "session", label: t("worktrees.col.session"), width: "25%", hideWhenCompact: true },
  { key: "state", label: t("worktrees.col.state"), width: "15%", hideWhenCompact: true },
  { key: "size", label: t("worktrees.col.size"), width: "10%", hideWhenCompact: true },
  { key: "actions", label: "", width: "15%", align: "end", hideWhenCompact: true },
];
const filterOptions: { value: WorktreeFilter; label: string }[] = [
  { value: "all", label: t("worktrees.filter.all") },
  { value: "used", label: t("worktrees.filter.used") },
  { value: "merged", label: t("worktrees.filter.merged") },
];

const skippedNotice = $derived(skippedNoticeOf(sessions.value?.skipped ?? 0));
const sessionsByName = $derived(
  new Map<string, Session>((sessions.value?.sessions ?? []).map((session) => [session.name, session])),
);
const rows = $derived(releasedWorktrees(worktrees.value ?? [], sessionsByName));
const merged = $derived(mergedWorktrees(rows));
const projects = $derived(projectBranches.value?.projects ?? []);
const branches = $derived(projectBranches.value?.branches ?? null);
const branchLists = $derived(branches?.ok ? branches.value : null);
const branchesFailure = $derived(branches?.ok === false ? branches.failure : projectBranches.failure);
const repos = $derived(worktreeRepos(rows, projects));
const shown = $derived(repos.find(({ repo }) => repo === chosenRepo) ?? repos[0]);
const project = $derived(shown === undefined ? null : projectOfRepo(shown.repo, projects));
const shownBranches = $derived(
  branchLists?.find((list) => repoShortName(list.repo) === repoShortName(shown?.repo ?? "")) ?? null,
);
const figures = $derived(worktreeFigures(rows));
const branchTotals = $derived(branchLists === null ? null : branchFigures(branchLists));

function sessionOf(row: WorktreeRow): Session | undefined {
  return row.session === null ? undefined : sessionsByName.get(row.session);
}

function stateOf(row: WorktreeRow): WorktreeState {
  const pullRequest = sessionOf(row)?.pullRequest ?? null;
  return worktreeState(row, pullRequest !== null && isPullRequestOpen(pullRequest) ? pullRequest.number : null);
}

function stateText(state: WorktreeState): string {
  switch (state.kind) {
    case "pull":
      return t("worktrees.state.pull", { number: state.number });
    case "unpushed":
      return t("worktrees.state.unpushed", { count: state.count });
    default:
      return t(`worktrees.state.${state.kind}`);
  }
}

function sessionText(row: WorktreeRow): string {
  if (row.session !== null) {
    return sessionOf(row)?.task || row.session;
  }
  if (row.merged === true) {
    return t("worktrees.finished");
  }
  return row.freeSince === null
    ? t("worktrees.noSession")
    : t("worktrees.freeSince", { since: sinceText(row.freeSince * 1000, Date.now(), t) });
}

function dotTone(row: WorktreeRow): "err" | "mu" | "idle" {
  if (row.missing || row.broken) {
    return "err";
  }
  return row.session === null ? "idle" : "mu";
}

function atLeast(value: string, partial: boolean): string {
  return partial ? t("worktrees.kpi.atLeast", { value }) : value;
}

function resumable(row: WorktreeRow): boolean {
  return !(row.missing || row.broken) && row.merged !== true && row.branch !== "";
}

function problemOf(key: string, failure: Failure): Problem {
  return { key, lead: failureLead(failure, t), detail: failureDetail(failure, t) };
}

async function openEditor(row: WorktreeRow) {
  if (row.host !== "") {
    problems = [{ key: worktreeKey(row), lead: t("worktrees.editorRemote", { host: row.host }), detail: undefined }];
    return;
  }
  const refusal = await openInEditor(row.path);
  problems =
    refusal === null
      ? []
      : [{ key: worktreeKey(row), lead: t(`follow.editor.${refusal.code}`, { detail: refusal.detail }), detail: undefined }];
}

async function openSessionTerminal(row: WorktreeRow, session: string) {
  const failure = await openTerminal(session, language);
  if (failure !== null) {
    problems = [problemOf(worktreeKey(row), failure)];
    return;
  }
  problems = [];
  onterminal(session);
}

async function removeAsked({ rows: asked }: Removal) {
  removal = null;
  const failures = await removeWorktrees(asked, removalLock, (call) => callFailure(call, language));
  if (failures === null) {
    return;
  }
  problems = failures.map(({ key, failure }) => problemOf(key, failure));
  await Promise.all([worktrees.reload(), sessions.reload(), projectBranches.reload()]);
}

function askRemoval(row: WorktreeRow) {
  removal = { rows: [row], merged: false };
}
</script>

{#snippet stateChip(row: WorktreeRow)}
  {@const state = stateOf(row)}
  <Chip tone={stateTone[state.kind]} outline={state.kind === "pull"}>{stateText(state)}</Chip>
{/snippet}

{#snippet sessionCell(row: WorktreeRow)}
  <Text size="md" tone={row.session === null ? "di" : "mu"} truncate title={row.session ?? undefined}>{sessionText(row)}</Text>
{/snippet}

{#snippet sizeCell(row: WorktreeRow)}
  {#if row.size !== null}
    <Text size="md" tone="mu" numeric>{atLeast(formatDiskSize(language, row.size), !row.sizeComplete)}</Text>
  {/if}
{/snippet}

{#snippet branchCell(row: WorktreeRow)}
  <Stack direction="row" gap={2} align="center">
    <Stack basisCss="var(--space-14)" align="center">
      {#if row.merged === true}
        <Icon glyph={GitMerge} size={13} tone="mu" />
      {:else}
        <Dot tone={dotTone(row)} />
      {/if}
    </Stack>
    <Text size="sm" tone="fg" mono truncate>{worktreeTarget(row)}</Text>
  </Stack>
  {#if row.branch !== ""}
    <Stack paddingCss="0 0 0 var(--space-22)">
      <Text size="xs" tone="di" mono truncate title={worktreeLocation(row)}>{worktreeLocation(row)}</Text>
    </Stack>
  {/if}
{/snippet}

{#snippet actionCell(row: WorktreeRow, compact: boolean)}
  <Stack direction="row" gap={1} align="center" justify="end">
    {#if row.session !== null}
      {@const session = row.session}
      <IconButton glyph={CodeGlyph} label={t("follow.editor")} size="sm" glyphSize={14} onclick={() => void openEditor(row)} />
      <IconButton glyph={SquareTerminal} label={t("follow.terminal")} size="sm" glyphSize={14} onclick={() => void openSessionTerminal(row, session)} />
    {:else if resumable(row)}
      <Reveal shown={compact}>
        <IconButton glyph={TrashGlyph} label={t("worktrees.remove", { target: worktreeTarget(row) })} size="sm" glyphSize={14} disabled={removalLock.held} onclick={() => askRemoval(row)} />
      </Reveal>
      {#if resumesHere(row)}
        <Button variant="ghost" size="sm" onclick={() => ondraft(worktreeDraft(row, projectOfRepo(row.repo, projects) ?? ""))}>{t("worktrees.resume")}</Button>
      {/if}
    {:else}
      <Button variant="ghost" size="sm" icon={TrashGlyph} iconSize={12} disabled={removalLock.held} onclick={() => askRemoval(row)}>{t("worktrees.delete")}</Button>
    {/if}
  </Stack>
{/snippet}

{#snippet cell(row: WorktreeRow, key: string, compact: boolean)}
  {#if key === "branch"}
    {@render branchCell(row)}
    {#if compact}
      <Stack direction="column" gap={1} paddingCss="var(--space-4) 0 0 var(--space-22)">
        {@render sessionCell(row)}
        <Stack direction="row" gap={2} align="center">
          {@render stateChip(row)}
          <Stack grow>{@render sizeCell(row)}</Stack>
          {@render actionCell(row, true)}
        </Stack>
      </Stack>
    {/if}
  {:else if key === "session"}
    {@render sessionCell(row)}
  {:else if key === "state"}
    {@render stateChip(row)}
  {:else if key === "size"}
    {@render sizeCell(row)}
  {:else}
    {@render actionCell(row, false)}
  {/if}
{/snippet}

{#snippet kpis()}
  <Stack direction="row" gapCss="var(--space-12)" wrap>
    <Kpi
      dense="roomy"
      wrapHint
      valueSize="stat"
      label={t("worktrees.kpi.worktrees")}
      value={figures.total}
      hint={t(`worktrees.kpi.used.${pluralForm(language, figures.used)}`, { count: figures.used })}
    />
    {#if figures.bytes !== null}
      <Kpi
        dense="roomy"
        wrapHint
        valueSize="stat"
        label={t("worktrees.kpi.disk")}
        value={atLeast(formatDiskSize(language, figures.bytes), figures.partial)}
        hint={t("worktrees.kpi.diskMerged", { size: formatDiskSize(language, figures.mergedBytes) })}
      />
    {/if}
    {#if branchTotals !== null}
      <Kpi
        dense="roomy"
        wrapHint
        valueSize="stat"
        label={t("worktrees.kpi.branches")}
        value={atLeast(String(branchTotals.total), branchTotals.partial)}
        hint={t(`worktrees.kpi.branchesMerged.${pluralForm(language, branchTotals.merged)}`, { count: branchTotals.merged })}
      />
    {/if}
  </Stack>
{/snippet}

<SettingsPage gapCss="var(--space-16)" title={t("worktrees.title")} description={t("worktrees.intro")}>
  {#snippet actions()}
    {#if merged.length > 0}
      <Button variant="outline" size="sm" icon={TrashGlyph} iconSize={13} disabled={removalLock.held} onclick={() => { removal = { rows: merged, merged: true }; }}>
        {t(`worktrees.cleanup.${pluralForm(language, merged.length)}`, { count: merged.length })}
      </Button>
    {/if}
  {/snippet}
  {#if worktrees.stale}
    <Notice lead={t("daemon.stale")} />
  {/if}
  {#if skippedNotice !== null}
    <Notice lead={t(skippedNotice.key, skippedNotice.params)} />
  {/if}
  {#if branchesFailure !== null}
    <Notice lead={failureLead(branchesFailure, t)} detail={failureDetail(branchesFailure, t)} />
  {/if}
  {#each problems as problem (problem.key)}
    <Notice lead={problem.lead} detail={problem.detail} />
  {/each}

  <Stack direction="column" gapCss="var(--space-22)">
    <DaemonSection resource={worktrees} loadingKey="worktrees.loading" offlineKey="worktrees.offline">
      {#snippet content()}
        <Stack direction="column" gapCss="var(--space-12)">
          {@render kpis()}
          {#if shown === undefined}
            <DashedNote>{t("worktrees.none")}</DashedNote>
          {:else}
            {@const visible = shown.rows.filter((row) => worktreeMatches(row, filter))}
            <Card fid="worktrees-table" label={shown.repo} bare clip>
              {#snippet header()}
                <Stack direction="row" gap={2} align="center" grow>
                  <WorktreeRepoPicker value={shown.repo} mark={projectMarkOf(project ?? repoShortName(shown.repo), projects)} {repos} onselect={(repo) => { chosenRepo = repo; }} />
                  <Stack grow justify="end" direction="row">
                    <Segmented
                      boxedLabels
                      label={t("worktrees.filter.label")}
                      options={filterOptions}
                      value={filter}
                      onselect={(next) => { filter = next; }}
                    />
                  </Stack>
                </Stack>
              {/snippet}
              {#if visible.length === 0}
                <Stack paddingCss="var(--space-10) var(--space-14)">
                  <DashedNote>{t(shown.rows.length === 0 ? "worktrees.none" : "worktrees.filter.none")}</DashedNote>
                </Stack>
              {:else}
                <DataTable
                  label={t("worktrees.tableLabel", { repo: shown.repo })}
                  {columns}
                  rows={visible}
                  rowKey={worktreeKey}
                  compactMaxWidth={700}
                  tightRows
                  {cell}
                />
              {/if}
            </Card>
          {/if}
        </Stack>
      {/snippet}
    </DaemonSection>

    {#if shown !== undefined && projectBranches.value !== null}
      <SettingsSection title={t("worktrees.rules.title")}>
        {#if project === null}
          <DashedNote>{t("worktrees.rules.noProject", { repo: repoShortName(shown.repo) })}</DashedNote>
        {:else}
          {#key project}
            <WorktreeRulesCard {project} branches={shownBranches} {daemonOnline} />
          {/key}
        {/if}
      </SettingsSection>
    {/if}
  </Stack>
</SettingsPage>

{#if removal !== null}
  {@const asked = removal}
  <WorktreeRemovalDialog
    rows={asked.rows}
    merged={asked.merged}
    onconfirm={() => void removeAsked(asked)}
    onclose={() => { removal = null; }}
  />
{/if}
