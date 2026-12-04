<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Code, Field, Fields, GitPullRequest, IconButton, Progress, SidePanel, Spacer, Stack, Text, X } from "../lib/ui";
import { formatCost, formatCount } from "../model/format";
import type { Session } from "../model/sessions";
import { pullRequestLabel, statusLook } from "./status";

interface Props {
  session: Session;
  onclose: () => void;
}

let { session, onclose }: Props = $props();

const { language, t } = useLocale();
const usage = $derived(session.usage);
const pullRequest = $derived(session.pullRequest);
const prLabel = $derived(pullRequest ? pullRequestLabel(pullRequest.state, pullRequest.draft) : null);
</script>

<SidePanel label={t("panel.label")}>
  {#snippet header()}
    <Text weight={500} tone="fg">{t("panel.title")}</Text>
    <Spacer />
    <IconButton glyph={X} label={t("panel.hide")} size="sm" onclick={onclose} />
  {/snippet}
  <Stack gap={5}>
    <Fields title={t("panel.session")}>
      <Field term={t("panel.status")}>
        <Chip tone={statusLook[session.status].tone}>{t(statusLook[session.status].label)}</Chip>
      </Field>
      {#if usage && usage.pausedReason !== ""}
        <Field term={t("panel.pausedReason")}><Text size="md" tone="warn">{usage.pausedReason}</Text></Field>
      {/if}
      <Field term={t("panel.agent")}>
        <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
      </Field>
      <Field term={t("panel.project")}>
        <Text size="md" tone={session.project === "" ? "di" : "tx"}>{session.project === "" ? t("session.noProject") : session.project}</Text>
      </Field>
      {#if session.worktree !== ""}
        <Field term={t("panel.worktree")}><Code>{session.worktree}</Code></Field>
      {/if}
      <Field term={t("panel.gateways")}>
        <Text size="md" tone={session.gateways.length === 0 ? "di" : "tx"} truncate>
          {session.gateways.length === 0 ? t("panel.noGateway") : session.gateways.join(", ")}
        </Text>
      </Field>
      {#if session.task !== ""}
        <Field term={t("panel.task")}><Text size="md" truncate>{session.task}</Text></Field>
      {/if}
    </Fields>
    <Fields title={t("panel.usage")}>
      {#if usage}
        <Field term={t("panel.cost")}>
          <Text size="md" numeric>{formatCost(language, usage.cost)}</Text>
          {#if usage.costCap > 0}
            <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} />
            <Text size="xs" tone="di" numeric>{formatCost(language, usage.costCap)}</Text>
          {/if}
        </Field>
        <Field term={t("panel.tokensIn")}><Text size="md" numeric>{formatCount(language, usage.tokensIn)}</Text></Field>
        <Field term={t("panel.tokensOut")}><Text size="md" numeric>{formatCount(language, usage.tokensOut)}</Text></Field>
        <Field term={t("panel.turns")}><Text size="md" numeric>{usage.turns}</Text></Field>
      {:else}
        <Text size="md" tone="di">{t("panel.noUsage")}</Text>
      {/if}
    </Fields>
    {#if pullRequest}
      <Fields title={t("panel.pullRequest")}>
        <Field term={t("panel.status")}>
          <Chip tone={pullRequest.state === "merged" ? "agent" : pullRequest.state === "open" ? "ok" : "neutral"} icon={GitPullRequest}>
            {pullRequest.number}
          </Chip>
          {#if prLabel}
            <Text size="md" tone="mu">{t(prLabel)}</Text>
          {/if}
        </Field>
      </Fields>
    {/if}
  </Stack>
</SidePanel>
