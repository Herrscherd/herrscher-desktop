<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Chip, Notice, Spacer, Stack, Text } from "../lib/ui";
import { loadWorktrees } from "../model/creation";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing } from "../model/listing";
import { clockOfDay } from "../model/time";
import { type WorktreeRow, type WorktreeState, worktreeState } from "../model/worktrees";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let worktrees = $state<Listing<WorktreeRow> | null>(null);
let lastRead = $state<number | null>(null);
const startRead = latestRequests();

const stateTone: Record<WorktreeState, "neutral" | "warn" | "err" | "info"> = {
  clean: "neutral",
  dirty: "warn",
  contained: "info",
  missing: "err",
  broken: "err",
};

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void loadList();
    });
  }
});

async function loadList() {
  await applyLatest(
    startRead,
    () => loadWorktrees(language),
    (next) => {
      worktrees = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}
</script>

{#snippet worktreeRow(worktree: WorktreeRow)}
  {@const state = worktreeState(worktree)}
  <Card>
    <Stack direction="column" gap={2}>
      <Stack direction="row" gap={2} align="center">
        <Text weight={500} mono>{worktree.branch === "" ? worktree.path : worktree.branch}</Text>
        <Chip tone={stateTone[state]}>{t(`worktrees.state.${state}`)}</Chip>
        <Spacer />
        <Text size="sm" tone="mu">
          {worktree.session === null ? t("worktrees.noSession") : t("worktrees.session", { session: worktree.session })}
        </Text>
      </Stack>
      <Text size="sm" tone="mu">{t("worktrees.repo", { repo: worktree.repo })}</Text>
      {#if worktree.base !== ""}
        <Text size="xs" tone="di">{t("worktrees.base", { base: worktree.base })}</Text>
      {/if}
      <Text size="xs" tone="di" mono>{worktree.path}</Text>
    </Stack>
  </Card>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("worktrees.title")}</Text>
    <Text size="sm" tone="di">{t("worktrees.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("worktrees.stale")} />
  {/if}
  {#if lastRead !== null}
    <Text size="xs" tone="di" numeric>{t("worktrees.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
  {/if}

  {#if worktrees === null}
    <Text tone="di">{daemonOnline ? t("worktrees.loading") : t("worktrees.offline")}</Text>
  {:else if !worktrees.ok}
    <Notice
      lead={t(`failure.${worktrees.failure.code}`)}
      detail={worktrees.failure.detail === "" ? t("daemon.noDetail") : worktrees.failure.detail}
    />
  {:else if worktrees.items.length === 0}
    <Text tone="di">{t("worktrees.none")}</Text>
  {:else}
    <Stack direction="column" gap={3}>
      {#each worktrees.items as worktree (worktree.path)}
        {@render worktreeRow(worktree)}
      {/each}
    </Stack>
  {/if}
</Stack>
