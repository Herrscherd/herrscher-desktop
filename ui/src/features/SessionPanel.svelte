<script lang="ts">
import { untrack } from "svelte";
import { type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CirclePause,
  Code,
  Field,
  Fields,
  Icon,
  IconButton,
  Indent,
  Link,
  Notice,
  Progress,
  SectionToggle,
  Separator,
  SidePanel,
  Spacer,
  Stack,
  Text,
  type Tone,
  UsersGlyph,
  X,
} from "../lib/ui";
import { pausedReasonLabel } from "../model/cap";
import { type CheckMark, checkLabel, checkMarkOf, checkShownText } from "../model/checkLabel";
import { failureDetail, failureLead } from "../model/failure";
import { formatDollars, formatPanelDollars } from "../model/format";
import { sessionMoveCall } from "../model/hosts";
import { injectedMemoryText } from "../model/memory";
import { checksTone, type PanelTab, pullRequestWatchTarget } from "../model/pr";
import type { Registry } from "../model/registry.svelte";
import { isSessionBusy, runSessionAction } from "../model/sessionAction";
import { listedChecksOf, previousAgentsLimit, type Session } from "../model/sessions";
import { lineageOf, runningCountOf, subagentThread } from "../model/subagents";
import { clockOfDay, durationText, elapsedSince, elapsedText } from "../model/time";
import { vendorProductLabel } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import { sendCall } from "../verbs/call";
import HostPicker from "./HostPicker.svelte";
import ObjectSurfaces from "./ObjectSurfaces.svelte";
import SessionGitBlock from "./SessionGitBlock.svelte";
import SubagentLine from "./SubagentLine.svelte";
import { previousStatusLabel } from "./status";

interface Props {
  registry: Registry;
  workspace: Workspace;
  session: Session;
  onclose: () => void;
  overlay: boolean;
}

let { registry, workspace, session, onclose, overlay }: Props = $props();

const { language, t } = useLocale();
const checkGlyphs = {
  passed: CircleCheck,
  running: CircleDashed,
  queued: CirclePause,
  neutral: Circle,
  failed: CircleAlert,
} as const;
const checkTones: Record<CheckMark, Tone> = {
  passed: "sage",
  running: "info",
  queued: "di",
  neutral: "di",
  failed: "ci-failed",
};
const usage = $derived(session.usage);
const info = $derived(workspace.infoOf(session.name));
const subagents = $derived(subagentThread(workspace.sessions, session.name, workspace.daemonNow));
const lineage = $derived(lineageOf(workspace.sessions, session.name));
const hasAgents = $derived(subagents.length > 0 || lineage !== null || session.previousAgents.length > 0);
const clockNow = $derived(workspace.daemonNow ?? workspace.now);
const runningCount = $derived(lineage ? runningCountOf(lineage) : 0);
const pullRequest = $derived(workspace.pullRequests[session.name] ?? null);
const pullRequestSummary = $derived(pullRequest?.kind === "loaded" ? { number: pullRequest.pr.number, draft: pullRequest.pr.draft } : null);
const hostText = $derived(session.host === "" ? t("newSession.hostLocal") : session.host);
let changingHost = $state(false);
let hostDraft = $state("");
const hostBusy = $derived(isSessionBusy(session.name));
let hostFailure = $state<Failure | null>(null);
const listedChecks = $derived(listedChecksOf(session));
const memoryText = $derived(injectedMemoryText(workspace.transcript.memoryItems, language, t));
let requestedTab = $state<PanelTab>("session");
let showPrevious = $state(false);
const tab = $derived(requestedTab === "agents" && !hasAgents ? "session" : requestedTab);
const launchedAt = $derived(usage?.startedAt ?? null);

function launchedText(parent: Session, instant: number): string {
  return t("lineage.launchedAt", {
    agent: parent.agent === "" ? t("session.noAgent") : parent.agent,
    time: clockOfDay(instant, language),
  });
}

$effect(() => {
  void session.name;
  changingHost = false;
  hostFailure = null;
});

$effect(() => {
  const hasPullRequest = session.pullRequest !== null;
  const target = pullRequestWatchTarget(tab, session.name, hasPullRequest);
  untrack(() => workspace.watchPullRequests(target, hasPullRequest));
  return () => untrack(() => workspace.watchPullRequests(null, false));
});

function startHostChange(): void {
  hostDraft = session.host;
  changingHost = true;
  hostFailure = null;
}

function cancelHostChange(): void {
  changingHost = false;
  hostFailure = null;
}

async function confirmHostChange(): Promise<void> {
  const target = session.name;
  const outcome = await runSessionAction(target, async () => outcomeFailure(await sendCall(sessionMoveCall(target, hostDraft), language)));
  if (outcome.status === "busy" || target !== session.name) {
    return;
  }
  hostFailure = outcome.failure;
  if (outcome.failure === null) {
    changingHost = false;
  }
}

function dateTimeText(instant: number): string {
  return new Date(instant).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
}

</script>

<SidePanel label={t("panel.label")} {overlay}>
  {#snippet header()}
    <Button variant={tab === "session" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "session")}>
      {t("panel.tabSession")}
    </Button>
    <Button variant={tab === "git" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "git")}>
      {t("panel.tabGit")}
    </Button>
    {#if hasAgents}
      <Button variant={tab === "agents" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "agents")}>
        {t("panel.tabAgents")}
      </Button>
    {/if}
    <Spacer />
    <IconButton glyph={X} label={t("panel.hide")} size="sm" onclick={onclose} />
  {/snippet}
  {#if tab === "session"}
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
              <Icon glyph={checkGlyphs[mark]} size={13} tone={checkTones[mark]} />
              <Text size="sm" tone={mark === "queued" || mark === "neutral" ? "mu" : "tx"} truncate>{check.name}</Text>
              <Spacer />
              <Text size="sm" tone="di" numeric>{checkShownText(check, t)}</Text>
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
          <Text size="sm" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : vendorProductLabel(session.agent, t)}{session.account === "" ? "" : `, ${session.account}`}</Text>
        </Field>
        <Field variant="flow" term={t("panel.host")}>
          <Stack direction="row" gap={2} align="center">
            <Text size="sm" tone="tx">{hostText}</Text>
            <Spacer />
            <Button variant="ghost" size="sm" disabled={hostBusy} onclick={startHostChange}>{t("panel.changeHost")}</Button>
          </Stack>
          {#if changingHost}
            <HostPicker bind:value={hostDraft} hosts={workspace.hostRows} />
            <Stack direction="row" gap={2} align="center">
              <Spacer />
              <Button variant="ghost" size="sm" disabled={hostBusy} onclick={cancelHostChange}>{t("panel.cancelAction")}</Button>
              <Button variant="accent" size="sm" disabled={hostBusy || hostDraft === session.host} onclick={() => void confirmHostChange()}>{t("panel.hostConfirm")}</Button>
            </Stack>
          {/if}
          {#if hostFailure !== null}
            <Notice lead={failureLead(hostFailure, t)} detail={failureDetail(hostFailure, t)} />
          {/if}
        </Field>
        {#if usage}
          <Field variant="flow" fid="session-cost" term={t("panel.cost")}>
            {#if usage.costCap > 0}
              <Stack direction="row" align="center">
                <Text size="sm" numeric width="100%">
                  {t("panel.costOf", { cost: formatPanelDollars(usage.cost), cap: formatPanelDollars(usage.costCap) })}
                </Text>
                <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} width={60} fill="mu" />
              </Stack>
            {:else}
              <Text size="sm" numeric>{formatPanelDollars(usage.cost)}</Text>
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
                <Text size="sm" tone="tx" numeric>{t("panel.issueNumber", { number: session.issue.number })}</Text>
              {:else}
                <Text size="sm" tone="tx" numeric>
                  {t("panel.issueValue", { number: session.issue.number, checked: session.issue.checked, total: session.issue.total })}
                </Text>
              {/if}
            </Stack>
          </Field>
        {/if}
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
    </Stack>
    <ObjectSurfaces {registry} object="session" row={session} />
  {:else if tab === "git"}
    <Fields title={t("panel.tabGit")}>
      {#if pullRequest === null || pullRequest.kind === "loading"}
        <Text size="md" tone="di">{t("git.loading")}</Text>
      {:else if pullRequest.kind === "unavailable"}
        <Text size="md" tone="warn">{t("git.unavailable")}</Text>
        {#if pullRequest.reason !== null}
          <Text size="xs" tone="di">{pullRequest.reason}</Text>
        {/if}
      {:else if pullRequest.kind === "unrecorded"}
        <Text size="md" tone="di">{t("git.unrecorded")}</Text>
      {:else}
        <Field term={t("git.pullRequest")}>
          {#if pullRequest.details.kind === "loaded"}
            <Text size="md" tone="tx">#{pullRequest.pr.number} {pullRequest.details.details.title}</Text>
          {:else}
            <Text size="md" tone="tx">#{pullRequest.pr.number}</Text>
            <Text size="md" tone="warn">{t("git.detailsUnavailable")}</Text>
            {#if pullRequest.details.reason !== null}
              <Text size="xs" tone="di">{pullRequest.details.reason}</Text>
            {/if}
          {/if}
          {#if pullRequest.pr.url !== null}
            <Link href={pullRequest.pr.url} label={t("git.openPullRequestLink", { number: pullRequest.pr.number })}>{t("git.openLink")}</Link>
          {/if}
        </Field>
        <Field term={t("git.branch")}>
          {#if pullRequest.details.kind === "loaded"}
            <Code>{pullRequest.details.details.head} → {pullRequest.details.details.base}</Code>
          {:else}
            <Text size="md" tone="warn">{t("git.detailsUnavailable")}</Text>
          {/if}
        </Field>
        <Field term={t("git.status")}>
          <Text size="md" tone="tx">{t(`git.state.${pullRequest.pr.state}`)}{pullRequest.pr.draft ? ` · ${t("git.draft")}` : ""}</Text>
        </Field>
        <Field term={t("git.mergeState")}>
          <Text size="md" tone="tx">{t(`git.merge.${pullRequest.pr.merge}`)}</Text>
        </Field>
        {#if pullRequest.pr.headSha !== ""}
          <Field term={t("git.commit")}><Code>{pullRequest.pr.headSha.slice(0, 7)}</Code></Field>
        {/if}
        <Field term={t("git.checks")}>
          <Text size="md" tone="tx">{t(`git.checksState.${pullRequest.pr.checks}`)}</Text>
          {#if pullRequest.checks.kind === "unavailable"}
            <Text size="md" tone="warn">{t("git.checksUnavailable")}</Text>
            {#if pullRequest.checks.reason !== null}
              <Text size="xs" tone="di">{pullRequest.checks.reason}</Text>
            {/if}
          {:else if pullRequest.checks.checks.length === 0}
            <Text size="md" tone="di">{t("git.noChecks")}</Text>
          {:else}
            {#each pullRequest.checks.checks as check, index (index)}
              <Stack direction="row" gap={2} align="center">
                <Text size="md" tone="tx" truncate>{check.name}</Text>
                <Text size="xs" tone="di">{checkLabel(check, t)}</Text>
                {#if check.url !== null}
                  <Link href={check.url} label={t("git.openCheckLink", { name: check.name })}>{t("git.openLink")}</Link>
                {/if}
              </Stack>
            {/each}
          {/if}
        </Field>
      {/if}
    </Fields>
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
          <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
        </Field>
        {#if launchedAt !== null}
          <Field term={t("lineage.launchedBy")}><Text size="md" numeric>{launchedText(lineage.parent, launchedAt)}</Text></Field>
        {/if}
        {#if session.brief !== ""}
          <Field variant="compact" term={t("lineage.brief")}><Text size="sm" tone="tx" truncate minWidth="0" title={session.brief}>{session.brief}</Text></Field>
        {/if}
        {#if usage}
          <Field term={t("panel.cost")}><Text size="md" numeric>{formatDollars(language, usage.cost)}</Text></Field>
        {/if}
        <Stack direction="row" gap={2} align="center">
          <Button variant="secondary" size="sm" onclick={() => workspace.select(lineage.parent.name)}>
            {t("lineage.bringBack")}
          </Button>
          <Button variant="ghost" size="sm" label={t("lineage.stopLabel")} onclick={() => void workspace.interrupt(session.name)}>
            {t("lineage.stop")}
          </Button>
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
    {#if session.previousAgents.length > 0}
      <SectionToggle
        variant="row"
        title={t("subagents.previousTitle")}
        count={session.previousAgents.length >= previousAgentsLimit
          ? t("subagents.previousCapped", { count: previousAgentsLimit })
          : String(session.previousAgents.length)}
        bind:open={showPrevious}
      >
        {#snippet icon()}
          <UsersGlyph size={14} strokeWidth={1.75} aria-hidden="true" />
        {/snippet}
        {#each session.previousAgents as previous, index (index)}
          <Stack direction="column" gap={0}>
            <Stack direction="row" align="center" gap={2}>
              <Text size="md" truncate title={previous.name} fid="previous-agent">{previous.name}</Text>
              <Spacer />
              <Text size="xs" tone="di">{t(previousStatusLabel[previous.status])}</Text>
            </Stack>
            <Stack direction="row" align="center" gap={2}>
              {#if previous.endedAt !== null}
                <Text size="xs" tone="di" numeric>{elapsedText(elapsedSince(previous.endedAt, clockNow), t)}</Text>
              {/if}
              <Spacer />
              {#if previous.durationMilliseconds > 0}
                <Text size="xs" tone="di" numeric>{durationText(previous.durationMilliseconds, t)}</Text>
              {/if}
              <Text size="xs" tone="di" numeric>{formatDollars(language, previous.cost)}</Text>
            </Stack>
          </Stack>
        {/each}
      </SectionToggle>
    {/if}
  {/if}
</SidePanel>
