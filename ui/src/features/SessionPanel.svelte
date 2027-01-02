<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  CircleDot,
  Code,
  Field,
  Fields,
  History,
  Icon,
  IconButton,
  Indent,
  Laptop,
  Progress,
  Segmented,
  Separator,
  SidePanel,
  Spacer,
  Stack,
  StaleZone,
  StateNote,
  Text,
  X,
} from "../lib/ui";
import { isCostPause, pausedReasonLabel } from "../model/cap";
import { checkMarkOf, checkShownText } from "../model/checkLabel";
import { formatDollars } from "../model/format";
import { accountInUse } from "../model/health";
import { launcherNameOf, launchText } from "../model/launcher";
import { injectedMemoryText } from "../model/memory";
import { checksTone, type PanelTab, pullRequestWatchTarget } from "../model/pr";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import { hostTextOf, listedChecksOf, type Session } from "../model/sessions";
import { lineageOf, parentChain, runningCountOf, subagentThread } from "../model/subagents";
import { canBeStopped, threadState } from "../model/threads";
import { clockOfDay } from "../model/time";
import { vendorNames } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import BrandMark from "./BrandMark.svelte";
import { checkGlyphs, checkTones } from "./checkMarks";
import ObjectSurfaces from "./ObjectSurfaces.svelte";
import PreviousAgents from "./PreviousAgents.svelte";
import PullRequestFields from "./PullRequestFields.svelte";
import SessionGitBlock from "./SessionGitBlock.svelte";
import SessionHostMove from "./SessionHostMove.svelte";
import SubagentLine from "./SubagentLine.svelte";

interface Props {
  registry: Registry;
  workspace: Workspace;
  session: Session;
  onclose: () => void;
  overlay: boolean;
}

let { registry, workspace, session, onclose, overlay }: Props = $props();

const { language, t } = useLocale();
const vendorName = vendorNames();
const usage = $derived(session.usage);
const costCapped = $derived(isCostPause(session));
const info = $derived(workspace.infoOf(session.name));
const subagents = $derived(subagentThread(workspace.sessions, session.name, workspace.daemonNow));
const lineage = $derived(lineageOf(workspace.sessions, session.name));
const hasAgents = $derived(subagents.length > 0 || lineage !== null || session.previousAgents.length > 0);
const stoppable = $derived(canBeStopped(threadState(session, workspace.signalsOf(session.name))));
const clockNow = $derived(workspace.daemonNow ?? workspace.now);
const runningCount = $derived(lineage ? runningCountOf(lineage) : 0);
const pullRequest = $derived(workspace.pullRequests[session.name] ?? null);
const pullRequestSummary = $derived(pullRequest?.kind === "loaded" ? { number: pullRequest.pr.number, draft: pullRequest.pr.draft } : null);
const hostText = $derived(hostTextOf(session, t));
const listedChecks = $derived(listedChecksOf(session));
const memoryText = $derived(injectedMemoryText(workspace.transcript.memoryItems, language, t));
let requestedTab = $state<PanelTab>("git");
const tab = $derived(requestedTab === "agents" && !hasAgents ? "git" : requestedTab);
const tabs = $derived<{ value: PanelTab; label: string }[]>([
  { value: "context", label: t("panel.tabSession") },
  { value: "git", label: t("panel.tabGit") },
  ...(hasAgents ? [{ value: "agents" as const, label: t("panel.tabAgents") }] : []),
]);
const launched = $derived(
  launchText(session, launcherNameOf(parentChain(workspace.sessions, session.name), workspace.health.snapshot, t), language, t),
);

$effect(() => {
  const hasPullRequest = session.pullRequest !== null;
  const target = pullRequestWatchTarget(tab, session.name, hasPullRequest);
  untrack(() => workspace.watchPullRequests(target, hasPullRequest));
  return () => untrack(() => workspace.watchPullRequests(null, false));
});

function dateTimeText(instant: number): string {
  return new Date(instant).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
}

</script>

{#snippet frozen()}
  {#if workspace.knownAt !== null}
    <StateNote icon={History} place="strip" fid="panel-frozen">{t("panel.frozen", { time: clockOfDay(workspace.knownAt, language) })}</StateNote>
  {/if}
{/snippet}

<SidePanel label={t("panel.label")} {overlay} strip={frozen}>
  {#snippet header()}
    <Segmented label={t("panel.label")} options={tabs} value={tab} onselect={(next) => (requestedTab = next)} />
    <Spacer />
    <IconButton glyph={X} label={t("panel.hide")} size="sm" glyphSize={14} onclick={onclose} />
  {/snippet}
  <StaleZone stale={workspace.knownAt !== null} depth="panel" blocked={t("daemon.awaitingLink")}>
    {#if tab === "git"}
      <Stack direction="column" gapCss="var(--space-14)">
        <SessionGitBlock name={session.name} pr={pullRequestSummary} daemonOnline={workspace.online} />
        <Stack direction="column" paddingCss="var(--space-4) 0">
          <Separator />
        </Stack>
        {#if pullRequest?.kind === "loaded" && pullRequest.checks.kind === "loaded" && pullRequest.checks.checks.length > 0}
          <Fields title={t("panel.checksOf", { number: pullRequest.pr.number })} titleFid="session-checks">
            <Stack direction="column" gap={2}>
            {#each pullRequest.checks.checks as check, index (index)}
              {@const mark = checkMarkOf(check)}
              <Stack direction="row" gap={2} align="center">
                <Text size="sm"><Icon glyph={checkGlyphs[mark]} size={13} tone={checkTones[mark]} /></Text>
                <Text size="sm" tone={mark === "queued" || mark === "neutral" ? "mu" : "tx"} truncate>{check.name}</Text>
                <Spacer />
                <Text size="sm" tone="di" numeric={mark !== "queued"}>{checkShownText(check, t, language)}</Text>
              </Stack>
            {/each}
            </Stack>
          </Fields>
          <Stack direction="column" paddingCss="var(--space-4) 0">
            <Separator />
          </Stack>
        {:else if listedChecks !== null}
          <Fields title={t("panel.checksOf", { number: listedChecks.number })}>
            <Text size="md" tone={checksTone(listedChecks.checks)}>{t(`git.checksState.${listedChecks.checks}`)}</Text>
          </Fields>
          <Stack direction="column" paddingCss="var(--space-4) 0">
            <Separator />
          </Stack>
        {/if}
        <Fields title={t("panel.session")} titleFid="session-title" variant="flow">
          <Field variant="flow" term={t("panel.provider")}>
            {#if session.agent === ""}
              <Text size="sm" tone="di">{t("session.noAgent")}</Text>
            {:else}
              <Stack direction="row" gap={1} align="center">
                <BrandMark name={session.agent} size="logo" />
                <Text size="sm" tone="tx" truncate>{[vendorName(session.agent), accountInUse(workspace.health.snapshot, session)].filter((part) => part !== "").join(", ")}</Text>
              </Stack>
            {/if}
          </Field>
          <Field variant="flow" term={t("panel.host")}>
            <Stack direction="row" gap={1} align="center">
              <Icon glyph={Laptop} size={12} />
              <Text size="sm" tone="tx" truncate>{hostText}</Text>
              <Spacer />
              <SessionHostMove {session} hosts={workspace.hostRows} sessionHosts={workspace.sessions.map((row) => row.host)} blocked={workspace.online ? undefined : t("daemon.awaitingLink")} onmoved={() => workspace.refresh()} onaddhost={() => registry.open(settingsRoute("hosts"))}>
                {#snippet content()}
                  {t("panel.changeHost")}
                {/snippet}
              </SessionHostMove>
            </Stack>
          </Field>
          {#if usage}
            <Field variant="flow" fid="session-cost" term={t("panel.cost")}>
              {#if usage.costCap > 0}
                <Stack direction="row" align="center">
                  <Text size="sm" tone={costCapped ? "err-soft" : "tx"} numeric width="100%">
                    {t("panel.costOf", { cost: formatDollars(usage.cost, { cents: costCapped }), cap: formatDollars(usage.costCap) })}
                  </Text>
                  <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} width={60} fill={costCapped ? "ci-failed" : "mu"} />
                </Stack>
              {:else}
                <Text size="sm" numeric>{formatDollars(usage.cost)}</Text>
              {/if}
            </Field>
          {/if}
          {#if memoryText !== null}
            <Field variant="flow" fid="session-memory" term={t("panel.memory")}><Text size="sm" tone="tx">{memoryText}</Text></Field>
          {/if}
          {#if session.issue !== null}
            <Field variant="flow" term={t("panel.issue")}>
              <Stack direction="row" gapCss="var(--space-4)" align="center">
                <Icon glyph={CircleDot} size={12} tone="sage" />
                {#if session.issue.checked === null || session.issue.total === null}
                  <Text size="sm" tone="tx">{t("panel.issueNumber", { number: session.issue.number })}</Text>
                {:else}
                  <Text size="sm" tone="tx">
                    {t("panel.issueValue", { number: session.issue.number, checked: session.issue.checked, total: session.issue.total })}
                  </Text>
                {/if}
              </Stack>
            </Field>
          {/if}
        </Fields>
      </Stack>
    {:else if tab === "context"}
      <Stack direction="column" gapCss="var(--space-14)">
        <Fields title={t("panel.session")} variant="flow">
          {#if info === null}
            <Text size="sm" tone="di">{t("panel.infoMissing")}</Text>
          {/if}
          {#if usage && usage.pausedReason !== ""}
            <Field variant="flow" term={t("panel.pausedReason")}><Text size="sm" tone="warn">{pausedReasonLabel(usage.pausedReason, t)}</Text></Field>
          {/if}
          {#if info && info.model !== ""}
            <Field variant="flow" term={t("panel.model")}><Text size="sm" tone="tx">{info.model}</Text></Field>
          {/if}
          {#if info && info.effort !== ""}
            <Field variant="flow" term={t("panel.effort")}><Text size="sm" tone="tx">{info.effort}</Text></Field>
          {/if}
          {#if usage}
            <Field variant="flow" term={t("panel.tokens")}>
              <Text size="sm" numeric>
                {t("panel.tokensValue", { input: usage.tokensIn.toLocaleString(language), output: usage.tokensOut.toLocaleString(language) })}
              </Text>
            </Field>
            <Field variant="flow" term={t("panel.turns")}><Text size="sm" numeric>{usage.turns.toLocaleString(language)}</Text></Field>
            {#if usage.startedAt !== null}
              <Field variant="flow" term={t("panel.started")}><Text size="sm" numeric>{dateTimeText(usage.startedAt)}</Text></Field>
            {/if}
          {/if}
          {#if info && info.contextWindow > 0}
            <Field variant="flow" term={t("panel.context")}>
              <Text size="sm" numeric>
                {t("panel.contextValue", { tokens: info.contextTokens.toLocaleString(language), window: info.contextWindow.toLocaleString(language) })}
              </Text>
            </Field>
          {/if}
          {#if session.worktree !== ""}
            <Field variant="flow" term={t("panel.worktree")}><Code>{session.worktree}</Code></Field>
          {/if}
          {#if session.gateways.length > 0}
            <Field variant="flow" term={t("panel.gateways")}><Text size="sm" tone="tx">{session.gateways.join(", ")}</Text></Field>
          {/if}
        </Fields>
        {#if session.pullRequest !== null}
          <PullRequestFields {pullRequest} />
        {/if}
      </Stack>
      <ObjectSurfaces {registry} object="session" row={session} />
    {:else}
      {#if lineage !== null}
        <Fields title={t("lineage.label")}>
          <Text size="xs" tone="di" numeric>{t("lineage.running", { count: runningCount })}</Text>
          <Indent depth={0}>
            <SubagentLine name={lineage.root.name} task={lineage.root.task} status={lineage.root.status} />
          </Indent>
          {#each lineage.rows as row (row.session.name)}
            <Indent depth={row.depth}>
              <SubagentLine name={row.session.name} task={row.session.task} status={row.session.status} />
            </Indent>
          {/each}
        </Fields>
        <Fields title={t("lineage.thisAgent")}>
          <Field term={t("panel.agent")}>
            <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : vendorName(session.agent)}</Text>
          </Field>
          <Field term={t("lineage.launchedBy")}><Text size="md" numeric>{launched}</Text></Field>
          {#if session.brief !== ""}
            <Field variant="compact" term={t("lineage.brief")}><Text size="sm" tone="tx" truncate minWidth="0" title={session.brief}>{session.brief}</Text></Field>
          {/if}
          {#if usage}
            <Field term={t("panel.cost")}><Text size="md" numeric>{formatDollars(usage.cost)}</Text></Field>
          {/if}
          <Stack direction="row" gap={2} align="center">
            <Button variant="secondary" size="sm" onclick={() => workspace.select(lineage.parent.name)}>
              {t("lineage.bringBack")}
            </Button>
            {#if stoppable}
              <Button variant="ghost" size="sm" label={t("lineage.stopLabel")} disabled={workspace.isInterrupting(session.name)} onclick={() => void workspace.interrupt(session.name)}>
                {t("lineage.stop")}
              </Button>
            {/if}
          </Stack>
        </Fields>
      {:else if subagents.length > 0}
        <Fields title={t("panel.tabAgents")}>
          {#each subagents as subagent (subagent.name)}
            <Indent depth={subagent.depth}>
              <SubagentLine name={subagent.name} task={subagent.task} status={subagent.status} />
            </Indent>
          {/each}
        </Fields>
      {/if}
      <PreviousAgents {session} now={clockNow} />
    {/if}
  </StaleZone>
</SidePanel>
