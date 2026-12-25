<script lang="ts">
import { useLocale } from "../i18n/context";
import { Code, Field, Fields, Link, Stack, Text } from "../lib/ui";
import { checkLabel } from "../model/checkLabel";
import type { PullRequestView } from "../model/workspace.svelte";

interface Props {
  pullRequest: PullRequestView | null;
}

let { pullRequest }: Props = $props();

const { t } = useLocale();
</script>

<Fields title={t("git.pullRequest")}>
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
