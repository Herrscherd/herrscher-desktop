<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Button,
  Code,
  Field,
  Fields,
  Icon,
  IconButton,
  Progress,
  SidePanel,
  Spacer,
  Stack,
  Text,
  X,
} from "../lib/ui";
import { pausedReasonLabel } from "../model/cap";
import { formatDollars } from "../model/format";
import type { Session } from "../model/sessions";
import { subagentsOf } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import { statusIconTone, statusLook } from "./status";

interface Props {
  workspace: Workspace;
  session: Session;
  onclose: () => void;
}

let { workspace, session, onclose }: Props = $props();

const { language, t } = useLocale();
const usage = $derived(session.usage);
const info = $derived(workspace.infoOf(session.name));
const subagents = $derived(subagentsOf(workspace.sessions, session.name));
const pullRequest = $derived(workspace.pullRequests[session.name] ?? null);
let requestedTab = $state<"session" | "git" | "agents">("session");
const tab = $derived(requestedTab === "agents" && subagents.length === 0 ? "session" : requestedTab);

$effect(() => {
  const name = session.name;
  untrack(() => {
    void workspace.loadPullRequest(name);
  });
});

function startedText(startedAt: number): string {
  return new Date(startedAt).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
}
</script>

<SidePanel label={t("panel.label")}>
  {#snippet header()}
    <Button variant={tab === "session" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "session")}>
      {t("panel.tabSession")}
    </Button>
    <Button variant={tab === "git" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "git")}>
      {t("panel.tabGit")}
    </Button>
    {#if subagents.length > 0}
      <Button variant={tab === "agents" ? "secondary" : "ghost"} size="sm" onclick={() => (requestedTab = "agents")}>
        {t("panel.tabAgents")}
      </Button>
    {/if}
    <Spacer />
    <IconButton glyph={X} label={t("panel.hide")} size="sm" onclick={onclose} />
  {/snippet}
  {#if tab === "session"}
    <Fields title={t("panel.session")}>
      {#if usage && usage.pausedReason !== ""}
        <Field term={t("panel.pausedReason")}><Text size="md" tone="warn">{pausedReasonLabel(usage.pausedReason, t)}</Text></Field>
      {/if}
      <Field term={t("panel.agent")}>
        <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
      </Field>
      {#if info && info.model !== ""}
        <Field term={t("panel.model")}><Text size="md" tone="tx" mono>{info.model}</Text></Field>
      {/if}
      {#if info && info.effort !== ""}
        <Field term={t("panel.effort")}><Text size="md" tone="tx">{info.effort}</Text></Field>
      {/if}
      <Field term={t("panel.host")}><Text size="md" tone="tx">{t("panel.hostLocal")}</Text></Field>
      {#if usage}
        <Field term={t("panel.cost")}>
          {#if usage.costCap > 0}
            <Text size="md" numeric>
              {t("panel.costOf", { cost: formatDollars(language, usage.cost), cap: formatDollars(language, usage.costCap) })}
            </Text>
            <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} width={60} fill="mu" />
          {:else}
            <Text size="md" numeric>{formatDollars(language, usage.cost)}</Text>
          {/if}
        </Field>
        <Field term={t("panel.tokens")}>
          <Text size="md" numeric>
            {t("panel.tokensValue", { input: usage.tokensIn.toLocaleString(language), output: usage.tokensOut.toLocaleString(language) })}
          </Text>
        </Field>
        <Field term={t("panel.turns")}><Text size="md" numeric>{usage.turns.toLocaleString(language)}</Text></Field>
        {#if usage.startedAt !== null}
          <Field term={t("panel.started")}><Text size="md" numeric>{startedText(usage.startedAt)}</Text></Field>
        {/if}
      {/if}
      {#if info && info.contextWindow > 0}
        <Field term={t("panel.context")}>
          <Text size="md" numeric>
            {t("panel.contextValue", { tokens: info.contextTokens.toLocaleString(language), window: info.contextWindow.toLocaleString(language) })}
          </Text>
        </Field>
      {/if}
      {#if session.worktree !== ""}
        <Field term={t("panel.worktree")}><Code>{session.worktree}</Code></Field>
      {/if}
      {#if session.gateways.length > 0}
        <Field term={t("panel.gateways")}><Text size="md" tone="tx">{session.gateways.join(", ")}</Text></Field>
      {/if}
    </Fields>
  {:else if tab === "git"}
    <Fields title={t("panel.tabGit")}>
      {#if pullRequest === null || pullRequest.kind === "loading"}
        <Text size="md" tone="di">{t("git.loading")}</Text>
      {:else if pullRequest.kind === "none"}
        <Text size="md" tone="di">{t("git.none")}</Text>
        <Text size="xs" tone="di">{pullRequest.reason}</Text>
      {:else if pullRequest.kind === "unavailable"}
        <Text size="md" tone="warn">{t("git.unavailable")}</Text>
      {:else}
        <Field term={t("git.pullRequest")}>
          <Text size="md" tone="tx">#{pullRequest.pr.number} {pullRequest.pr.title}</Text>
        </Field>
        <Field term={t("git.status")}>
          <Text size="md" tone="tx">{t(`git.state.${pullRequest.pr.state}`)}{pullRequest.pr.draft ? ` · ${t("git.draft")}` : ""}</Text>
        </Field>
        <Field term={t("git.branch")}><Code>{pullRequest.pr.head} → {pullRequest.pr.base}</Code></Field>
        {#if pullRequest.pr.headSha !== ""}
          <Field term={t("git.commit")}><Code>{pullRequest.pr.headSha.slice(0, 7)}</Code></Field>
        {/if}
        <Field term={t("git.checks")}>
          {#if pullRequest.checks === null}
            <Text size="md" tone="warn">{t("git.checksUnavailable")}</Text>
          {:else if pullRequest.checks.length === 0}
            <Text size="md" tone="di">{t("git.noChecks")}</Text>
          {:else}
            {#each pullRequest.checks as check (check.name)}
              <Stack direction="row" align="center" gap={2}>
                <Text size="md" truncate>{check.name}</Text>
                <Spacer />
                <Text size="xs" tone="di">{check.conclusion === "" ? check.status : check.conclusion}</Text>
              </Stack>
            {/each}
          {/if}
        </Field>
      {/if}
    </Fields>
  {:else}
    <Fields title={t("panel.tabAgents")}>
      {#each subagents as subagent (subagent.name)}
        <Stack direction="row" align="center" gap={2}>
          <Icon glyph={statusLook[subagent.status].glyph} size={12} tone={statusIconTone(subagent.status)} />
          <Text size="md" truncate>{subagent.task === "" ? subagent.name : subagent.task}</Text>
          <Spacer />
          <Text size="xs" tone="di">{t(statusLook[subagent.status].label)}</Text>
        </Stack>
      {/each}
    </Fields>
  {/if}
</SidePanel>
