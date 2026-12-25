<script lang="ts">
import { useLocale } from "../i18n/context";
import { Branch, Button, Card, FileText, GitBranch, Icon, LineageAvatar, Spacer, Stack, Text, UsersGlyph } from "../lib/ui";
import { type AgentPaints, principalPaint } from "../model/channel";
import { effortText } from "../model/efforts";
import { formatDollars } from "../model/format";
import { type ModelOption, modelLabelOf } from "../model/models";
import type { SessionInfo } from "../model/overview";
import { loadChanges, type ReviewChanges } from "../model/review";
import { loadSessionGit, type SessionGit } from "../model/sessionGit";
import { type Session, statusTone, titleOf } from "../model/sessions";
import { lastFlags, launchedByText, lineageOf, runningFor, type SideTab } from "../model/subagents";
import { durationText } from "../model/time";
import { statusLook } from "./status";

interface Props {
  sessions: Session[];
  session: Session;
  info: SessionInfo | null;
  models: ModelOption[];
  daemonNow: number | null;
  brand: string | null;
  paints: AgentPaints;
  tab: SideTab;
  onbringback: (name: string) => void;
  onstop: (name: string) => void;
}

let { sessions, session, info, models, daemonNow, brand, paints, tab, onbringback, onstop }: Props = $props();
const { language, t } = useLocale();

let changes = $state<ReviewChanges | null>(null);
let git = $state<SessionGit | null>(null);

$effect(() => {
  const name = session.name;
  let stale = false;
  changes = null;
  git = null;
  void Promise.all([loadChanges(name, language), loadSessionGit(name, language)]).then(([changeReading, gitReading]) => {
    if (stale) {
      return;
    }
    changes = changeReading.ok ? changeReading.value : null;
    git = gitReading.ok ? gitReading.value : null;
  });
  return () => {
    stale = true;
  };
});

const lineage = $derived(lineageOf(sessions, session.name));
const treeRows = $derived(lineage === null ? [] : [{ session: lineage.root, depth: 0 }, ...lineage.rows]);
const lasts = $derived(lastFlags(treeRows));
const running = $derived(treeRows.filter((row) => row.session.status === "running").length);
const launchedBy = $derived(launchedByText(sessions, session, language, t));
const contextShare = $derived(
  info === null || info.contextWindow <= 0
    ? ""
    : t("subagents.detail.contextShare", {
        percent: Math.round((info.contextTokens / info.contextWindow) * 100),
        window: `${Math.round(info.contextWindow / 1000)} k`,
      }),
);
const modelName = $derived(info === null ? "" : modelLabelOf(models, session.agent, info.model));
const modelLine = $derived(info === null ? "" : [modelName, effortText(info.effort, t)].filter((part) => part !== "").join(", "));
const changedSince = $derived(changes === null ? "" : t("subagents.changes.since", { base: changes.base }));

function rootSubtitle(): string {
  return [t("subagents.lineage.session"), modelName].filter((part) => part !== "").join(", ");
}

function rowElapsed(row: Session): string {
  const elapsed = runningFor(row, daemonNow);
  return elapsed === null ? t(statusLook[row.status].label) : durationText(elapsed, t);
}
</script>

<Stack direction="column" gap={3} paddingCss="var(--space-12) var(--space-14)" fid="sous-agents-lignee">
  {#if tab === "agents"}
    {#if changes !== null}
      <Card bare fid="lignee-changements" paddingCss="0 var(--space-10)" gapCss="var(--space-8)" fontSize="var(--fs-12)">
        <Stack direction="row" align="center" gap={2} height="var(--size-34)">
          <Icon glyph={FileText} size={13} tone="mu" />
          <Text size="xs" fontSize="var(--fs-12)" weight={500} tone="fg">{t("subagents.changes.label")}</Text>
          <Text size="xs" fontSize="var(--fs-12)" tone="di" truncate>{changedSince}</Text>
          <Text size="xs" tone="ok" numeric>{`+${changes.totals.added}`}</Text>
          <Text size="xs" tone="err" numeric>{`−${changes.totals.removed}`}</Text>
        </Stack>
      </Card>
    {/if}
    <Stack direction="column" gapCss="normal" fid="lignee-arbre">
      <Stack direction="row" align="center" gap={2} height="var(--space-24)" paddingX={2}>
        <Text size="xs" tone="di" weight={500}>{t("subagents.lineage")}</Text>
        <Text size="xs" tone="di" numeric>{t("subagents.lineageRunning", { count: running })}</Text>
      </Stack>
      {#each treeRows as row, index (row.session.name)}
        <Stack marginCss={row.depth > 0 ? "0 0 0 var(--space-28)" : undefined}>
          <Branch child={row.depth > 0} last={lasts[index] ?? true} tree="lineage">
            <Stack direction="row" align="center" gap={2} height="var(--space-40)" paddingX={2} highlight={row.session.name === session.name}>
              <LineageAvatar
                letter={row.session.name.charAt(0).toUpperCase()}
                color={(paints.get(row.session.name) ?? principalPaint).color}
                mark={row.depth === 0 ? brand : null}
                tone={statusTone(row.session.status)}
              />
              <Stack direction="column" gap={0}>
                <Text size="sm" fontSize="var(--fs-12-5)" tone={row.session.name === session.name ? "tx" : "mu"} truncate>
                  {row.depth === 0 ? titleOf(row.session) : row.session.name}
                </Text>
                <Text size="xs" fontSize="var(--fs-11)" tone="di" truncate>
                  {row.depth === 0 ? rootSubtitle() : row.session.task}
                </Text>
              </Stack>
              <Text size="xs" tone="di" numeric>{rowElapsed(row.session)}</Text>
            </Stack>
          </Branch>
        </Stack>
      {/each}
      <Stack direction="row" align="center" gap={2} height="var(--space-30)" paddingX={2} rounded fid="lignee-precedents">
        <Icon glyph={UsersGlyph} size={14} tone="mu" />
        <Text size="sm" tone="tx" truncate>{t("subagents.previousTitle")}</Text>
        <Text size="xs" tone="di" numeric>{String(session.previousAgents.length)}</Text>
      </Stack>
    </Stack>
    <Stack height="var(--space-1)" gapCss="normal" wash="line" marginCss="var(--space-4) 0" fid="lignee-separateur">
      <Spacer />
    </Stack>
    <Stack direction="column" gapCss="var(--space-2)" fid="lignee-detail">
      <Stack marginCss="0 0 var(--space-6)">
        <Text size="xs" tone="di" weight={500}>{t("subagents.detail.title")}</Text>
      </Stack>
      {#if modelLine !== ""}
        <Stack direction="row" align="center" height="var(--size-22)">
          <Text size="sm" tone="di" width="92px">{t("subagents.detail.model")}</Text>
          <Text size="sm" tone="tx" truncate>{modelLine}</Text>
        </Stack>
      {/if}
      {#if launchedBy !== ""}
        <Stack direction="row" align="center" height="var(--size-22)">
          <Text size="sm" tone="di" width="92px">{t("subagents.detail.launchedBy")}</Text>
          <Text size="sm" tone="tx" truncate>{launchedBy}</Text>
        </Stack>
      {/if}
      {#if session.usage !== null}
        <Stack direction="row" align="center" height="var(--size-22)">
          <Text size="sm" tone="di" width="92px">{t("subagents.detail.tools")}</Text>
          <Text size="sm" tone="tx" truncate>{t(session.usage.toolCalls === 1 ? "subagents.calls.one" : "subagents.calls.many", { count: session.usage.toolCalls })}</Text>
        </Stack>
      {/if}
      {#if contextShare !== ""}
        <Stack direction="row" align="center" height="var(--size-22)">
          <Text size="sm" tone="di" width="92px">{t("subagents.detail.context")}</Text>
          <Text size="sm" tone="tx" numeric truncate>{contextShare}</Text>
        </Stack>
      {/if}
      {#if session.usage !== null}
        <Stack direction="row" align="center" height="var(--size-22)">
          <Text size="sm" tone="di" width="92px">{t("subagents.detail.cost")}</Text>
          <Text size="sm" tone="tx" numeric truncate>{`${formatDollars(language, session.usage.cost)}, ${t("subagents.detail.costHint")}`}</Text>
        </Stack>
      {/if}
    </Stack>
    {#if lineage !== null}
      <Stack direction="row" gap={2} fid="lignee-actions">
        <Button variant="outline" size="sm" onclick={() => onbringback(lineage.parent.name)}>{t("lineage.bringBack")}</Button>
        <Button variant="outline" size="sm" label={t("lineage.stopLabel")} onclick={() => onstop(session.name)}>{t("lineage.stop")}</Button>
      </Stack>
    {/if}
  {:else if tab === "context"}
    <Stack direction="column" gap={2} fid="lignee-contexte">
      <Text size="xs" tone="di" weight={500}>{t("subagents.side.context")}</Text>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.detail.model")}</Text>
        <Text size="sm" tone="tx" truncate>{modelLine}</Text>
      </Stack>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.detail.context")}</Text>
        <Text size="sm" tone="tx" numeric truncate>{contextShare}</Text>
      </Stack>
    </Stack>
  {:else}
    <Stack direction="column" gap={2} fid="lignee-git">
      <Text size="xs" tone="di" weight={500}>{t("subagents.detail.git")}</Text>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.git.branch")}</Text>
        <Icon glyph={GitBranch} size={12} tone="di" />
        <Text size="sm" tone="tx" mono truncate>{git?.branch ?? session.branch}</Text>
      </Stack>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.git.base")}</Text>
        <Text size="sm" tone="tx" mono truncate>{git?.base ?? ""}</Text>
      </Stack>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.git.ahead")}</Text>
        <Text size="sm" tone="tx" numeric>{String(git?.ahead ?? 0)}</Text>
      </Stack>
      <Stack direction="row" align="center" height="var(--size-22)">
        <Text size="sm" tone="di" width="92px">{t("subagents.changes.label")}</Text>
        <Text size="sm" tone="ok" numeric>{changes === null ? "" : `+${changes.totals.added}`}</Text>
        <Text size="sm" tone="err" numeric>{changes === null ? "" : `−${changes.totals.removed}`}</Text>
      </Stack>
      {#if git !== null && git.unpushed.length === 0}
        <Text size="xs" tone="di">{t("subagents.git.none")}</Text>
      {/if}
      {#each git?.unpushed ?? [] as commit (commit.sha)}
        <Stack direction="row" align="center" height="var(--size-22)" gap={2}>
          <Text size="xs" tone="di" mono>{commit.sha.slice(0, 7)}</Text>
          <Text size="sm" tone="tx" truncate>{commit.subject}</Text>
        </Stack>
      {/each}
    </Stack>
  {/if}
</Stack>
