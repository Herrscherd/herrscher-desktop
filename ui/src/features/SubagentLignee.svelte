<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  CornerUpLeft,
  Field,
  Fields,
  FileText,
  Icon,
  LineageRow,
  Separator,
  Spacer,
  Square,
  Stack,
  Text,
} from "../lib/ui";
import { effortText } from "../model/efforts";
import { failureLead } from "../model/failure";
import { formatDollars } from "../model/format";
import { launchText } from "../model/launcher";
import type { Reading } from "../model/listing";
import type { SessionInfo } from "../model/overview";
import { loadChangesSummary, type ReviewChanges } from "../model/review";
import { loadSessionGit, type SessionGit } from "../model/sessionGit";
import { type Session, titleOf } from "../model/sessions";
import type { SideTab } from "../model/subagents";
import { isLive, type ThreadRow, type ThreadState } from "../model/threads";
import LineDelta from "./LineDelta.svelte";
import { lineageRowText, runningText } from "./lineageRowText";
import PreviousAgents from "./PreviousAgents.svelte";
import { threadDotTones, threadWords, toolAccessWords } from "./status";

interface Face {
  letter: string;
  fill: string;
}

interface Props {
  root: Session;
  rootState: ThreadState;
  rows: ThreadRow[];
  session: Session;
  state: ThreadState;
  launcher: string;
  info: SessionInfo | null;
  models: ReadonlyMap<string, string>;
  now: number;
  brand: string | null;
  faceOf: (name: string) => Face;
  tab: SideTab;
  onroot: () => void;
  onthread: (name: string) => void;
  onstop: () => void;
}

let {
  root,
  rootState,
  rows,
  session,
  state: sessionState,
  launcher,
  info,
  models,
  now,
  brand,
  faceOf,
  tab,
  onroot,
  onthread,
  onstop,
}: Props = $props();
const { language, t } = useLocale();

let changes = $state<Reading<ReviewChanges> | null>(null);
let git = $state<Reading<SessionGit> | null>(null);

$effect(() => {
  const name = session.name;
  let stale = false;
  changes = null;
  git = null;
  void loadChangesSummary(name, language).then((reading) => {
    if (!stale) {
      changes = reading;
    }
  });
  void loadSessionGit(name, language).then((reading) => {
    if (!stale) {
      git = reading;
    }
  });
  return () => {
    stale = true;
  };
});

const changed = $derived(changes?.ok && changes.value.totals.files > 0 ? changes.value : null);
const branch = $derived(git?.ok ? git.value.branch : session.branch);
const running = $derived([rootState, ...rows.map((row) => row.state)].filter(isLive).length);
const rootFace = $derived(faceOf(root.name));
const rootDetail = $derived(
  [t("subagents.lineage.session"), models.get(root.name) ?? ""].filter((part) => part !== "").join(", "),
);
const modelLine = $derived(
  [
    models.get(session.name) ?? "",
    info === null || info.effort === "" ? "" : t("subagents.detail.effort", { effort: effortText(info.effort, t) }),
  ]
    .filter((part) => part !== "")
    .join(", "),
);
const toolsLine = $derived.by(() => {
  const count = session.usage?.toolCalls ?? 0;
  return [
    session.toolAccess === null ? "" : t(toolAccessWords[session.toolAccess]),
    count === 0 ? "" : t(count === 1 ? "subagents.detail.calls.one" : "subagents.detail.calls.many", { count }),
  ]
    .filter((part) => part !== "")
    .join(", ");
});
const contextShare = $derived(
  info === null || info.contextWindow <= 0
    ? ""
    : t("subagents.detail.contextShare", {
        percent: Math.round((info.contextTokens / info.contextWindow) * 100),
        window: `${Math.round(info.contextWindow / 1000)} k`,
      }),
);
const cost = $derived(session.usage === null ? null : formatDollars(language, session.usage.cost));
</script>

{#snippet fact(term: string, value: string, numeric = false)}
  {#if value !== ""}
    <Field variant="compact" {term}>
      <Text size="sm" fontSize="var(--fs-12)" tone="tx" {numeric} truncate title={value}>{value}</Text>
    </Field>
  {/if}
{/snippet}

<Stack direction="column" gap={3} paddingCss="var(--space-12) var(--space-14)" fid="sous-agents-lignee">
  {#if tab === "agents"}
    {#if changed !== null}
      <Card bare fid="lignee-changements" paddingCss="0 var(--space-10)" gapCss="var(--space-8)" fontSize="var(--fs-12)">
        <Stack direction="row" align="center" gap={2} height="var(--size-34)">
          <Icon glyph={FileText} size={13} tone="mu" />
          <Text size="xs" fontSize="var(--fs-12)" weight={500} tone="fg">{t("subagents.changes.label")}</Text>
          <Text size="xs" fontSize="var(--fs-12)" tone="di" truncate>{t("subagents.changes.since", { base: changed.base })}</Text>
          <Spacer />
          <LineDelta added={changed.totals.added} removed={changed.totals.removed} />
        </Stack>
      </Card>
    {/if}
    <Stack direction="column" gapCss="normal" fid="lignee-arbre">
      <Stack direction="row" align="center" gap={2} height="var(--space-24)" paddingX={2}>
        <Text size="xs" tone="di" weight={500}>{t("subagents.lineage")}</Text>
        <Spacer />
        <Text size="xs" tone="di">{t("lineage.running", { count: running })}</Text>
      </Stack>
      <LineageRow
        name={titleOf(root)}
        detail={rootDetail}
        trailing={isLive(rootState) ? runningText(root.usage?.startedAt ?? null, now, t) : t(threadWords[rootState])}
        stateLabel={isLive(rootState) ? t(threadWords[rootState]) : ""}
        letter={rootFace.letter}
        fill={rootFace.fill}
        mark={brand}
        tone={threadDotTones[rootState]}
        onclick={onroot}
      />
      {#each rows as row (row.session.name)}
        {@const face = faceOf(row.session.name)}
        <LineageRow
          name={row.session.name}
          {...lineageRowText(row, now, t)}
          letter={face.letter}
          fill={face.fill}
          tone={threadDotTones[row.state]}
          branch={{ depth: row.depth, last: row.last }}
          active={row.session.name === session.name}
          onclick={() => onthread(row.session.name)}
        />
      {/each}
      <PreviousAgents fid="lignee-precedents" session={root} {now} />
    </Stack>
    <Stack marginCss="var(--space-4) 0" gapCss="normal"><Separator fid="lignee-separateur" /></Stack>
    <Stack direction="column" gapCss="normal" fid="lignee-detail">
      <Fields title={t("subagents.detail.title")}>
        {@render fact(t("subagents.detail.model"), modelLine)}
        {@render fact(t("subagents.detail.launchedBy"), launchText(session, launcher, language, t))}
        {@render fact(t("subagents.detail.tools"), toolsLine)}
        {@render fact(t("subagents.detail.context"), contextShare)}
        {#if cost !== null}
          <Field variant="compact" term={t("subagents.detail.cost")}>
            <Text size="sm" fontSize="var(--fs-12)" tone="tx" truncate title={`${cost}${t("subagents.detail.costHint")}`}><Text size="sm" fontSize="var(--fs-12)" tone="tx" numeric>{cost}</Text>{t("subagents.detail.costHint")}</Text>
          </Field>
        {/if}
      </Fields>
    </Stack>
    <Stack direction="row" gap={2} fid="lignee-actions">
      <Button variant="outline" size="sm" grow icon={CornerUpLeft} iconSize={13} onclick={onroot}>{t("lineage.bringBack")}</Button>
      {#if sessionState === "working"}
        <Button variant="outline" size="sm" icon={Square} iconSize={12} label={t("lineage.stopLabel")} onclick={onstop}>{t("lineage.stop")}</Button>
      {/if}
    </Stack>
  {:else if tab === "context"}
    <Stack direction="column" gapCss="normal" fid="lignee-contexte">
      <Fields title={t("subagents.side.context")}>
        {@render fact(t("subagents.detail.model"), modelLine)}
        {@render fact(t("subagents.detail.context"), contextShare)}
      </Fields>
    </Stack>
  {:else}
    <Stack direction="column" gap={2} fid="lignee-git">
      <Fields title={t("subagents.detail.git")}>
        {#if branch !== ""}
          <Field variant="compact" term={t("subagents.git.branch")}><Text size="sm" fontSize="var(--fs-12)" tone="tx" mono truncate title={branch}>{branch}</Text></Field>
        {/if}
        {#if git?.ok}
          {#if git.value.base !== ""}
            <Field variant="compact" term={t("subagents.git.base")}><Text size="sm" fontSize="var(--fs-12)" tone="tx" mono truncate title={git.value.base}>{git.value.base}</Text></Field>
          {/if}
          {@render fact(t("subagents.git.ahead"), String(git.value.ahead), true)}
        {/if}
        {#if changed !== null}
          <Field variant="compact" term={t("subagents.changes.label")}>
            <Stack direction="row" align="center" gap={2}><LineDelta added={changed.totals.added} removed={changed.totals.removed} /></Stack>
          </Field>
        {/if}
      </Fields>
      {#if git === null}
        <Text size="xs" tone="di">{t("subagents.git.loading")}</Text>
      {:else if !git.ok}
        <Text size="xs" tone="err">{failureLead(git.failure, t)}</Text>
      {:else if git.value.unpushed.length === 0}
        <Text size="xs" tone="di">{t("subagents.git.none")}</Text>
      {:else}
        {#each git.value.unpushed as commit (commit.sha)}
          <Stack direction="row" align="center" height="var(--size-22)" gap={2}>
            <Text size="xs" tone="di" mono>{commit.sha.slice(0, 7)}</Text>
            <Text size="sm" fontSize="var(--fs-12)" tone="tx" truncate title={commit.subject}>{commit.subject}</Text>
          </Stack>
        {/each}
      {/if}
    </Stack>
  {/if}
</Stack>
