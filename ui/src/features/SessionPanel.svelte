<script lang="ts">
import { useLocale } from "../i18n/context";
import { Chip, Code, Field, Fields, GitPullRequest, IconButton, Progress, SidePanel, Spacer, Stack, Text, X } from "../lib/ui";
import { formatCost } from "../model/format";
import type { Session } from "../model/sessions";
import { pullRequestLabel } from "./status";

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
      {#if usage && usage.pausedReason !== ""}
        <Field term={t("panel.pausedReason")}><Text size="md" tone="warn">{usage.pausedReason}</Text></Field>
      {/if}
      <Field term={t("panel.agent")}>
        <Text size="md" tone={session.agent === "" ? "di" : "tx"}>{session.agent === "" ? t("session.noAgent") : session.agent}</Text>
      </Field>
      {#if session.worktree !== ""}
        <Field term={t("panel.worktree")}><Code>{session.worktree}</Code></Field>
      {/if}
      {#if usage}
        <Field term={t("panel.cost")}>
          {#if usage.costCap > 0}
            <Text size="md" numeric>
              {t("panel.costOf", { cost: formatCost(language, usage.cost), cap: formatCost(language, usage.costCap) })}
            </Text>
            <Progress value={usage.cost / usage.costCap} label={t("panel.budget")} />
          {:else}
            <Text size="md" numeric>{formatCost(language, usage.cost)}</Text>
          {/if}
        </Field>
      {/if}
      {#if pullRequest}
        <Field term={t("panel.pullRequest")}>
          <Chip tone={pullRequest.state === "merged" ? "agent" : pullRequest.state === "open" ? "ok" : "neutral"} icon={GitPullRequest}>
            {pullRequest.number}
          </Chip>
          {#if prLabel}
            <Text size="md" tone="mu">{t(prLabel)}</Text>
          {/if}
        </Field>
      {/if}
    </Fields>
  </Stack>
</SidePanel>
