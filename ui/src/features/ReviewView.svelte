<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { DiffView, Footer, GitBranch, Icon, ListItem, Notice, Pane, Sidebar, Stack, Text } from "../lib/ui";
import {
  type ChangedFile,
  fileCountKey,
  loadChanges,
  patchLines,
  type ReviewChanges,
  selectedFile,
  shortHead,
} from "../model/review";
import type { Workspace } from "../model/workspace.svelte";

interface Props {
  workspace: Workspace;
}

type Load =
  | { state: "loading" }
  | { state: "ready"; changes: ReviewChanges }
  | { state: "failed"; failure: Failure };

const reviewRefreshMilliseconds = 30_000;

let { workspace }: Props = $props();

const { language, t } = useLocale();
const name = $derived(workspace.selectedName);
let load = $state<Load>({ state: "loading" });
let picked = $state<string | null>(null);

$effect(() => {
  const target = name;
  if (target === null) {
    return;
  }
  load = { state: "loading" };
  picked = null;
  let stale = false;
  const fetchChanges = () => {
    void loadChanges(target, language).then((outcome) => {
      if (stale) {
        return;
      }
      load = outcome.ok
        ? { state: "ready", changes: outcome.value }
        : { state: "failed", failure: outcome.failure };
    });
  };
  fetchChanges();
  const timer = setInterval(fetchChanges, reviewRefreshMilliseconds);
  return () => {
    stale = true;
    clearInterval(timer);
  };
});

function fileLabel(file: ChangedFile): string {
  return file.oldPath === null ? file.path : t("review.rename", { from: file.oldPath, to: file.path });
}
</script>

<Pane label={t("review.label")}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{t("review.title")}</Text>
    {#if name !== null}
      <Text size="xs" tone="di" mono truncate>{name}</Text>
    {/if}
  {/snippet}
  {#if name === null}
    <Stack padding={4}>
      <Text size="md" tone="di">{t("review.noSession")}</Text>
    </Stack>
  {:else if load.state === "loading"}
    <Stack padding={4}>
      <Text size="md" tone="di">{t("review.loading")}</Text>
    </Stack>
  {:else if load.state === "failed"}
    <Stack padding={4}>
      <Notice
        lead={t(`failure.${load.failure.code}`)}
        detail={load.failure.detail === "" ? t("daemon.noDetail") : load.failure.detail}
      />
    </Stack>
  {:else}
    {@const changes = load.changes}
    {@const current = selectedFile(changes.files, picked)}
    <Stack direction="row" align="stretch" grow>
      <Sidebar label={t("review.filesLabel")}>
        {#snippet header()}
          <Stack direction="row" gap={2} align="center">
            <Text size="sm" tone="tx" numeric>{t(fileCountKey(changes.totals.files), { files: changes.totals.files })}</Text>
            <Text size="xs" tone="ok" numeric>+{changes.totals.added}</Text>
            <Text size="xs" tone="err" numeric>−{changes.totals.removed}</Text>
          </Stack>
        {/snippet}
        {#if changes.truncated}
          <Text size="xs" tone="warn">{t("review.truncated")}</Text>
        {/if}
        {#if changes.files.length === 0}
          <Text size="xs" tone="di">{t("review.none")}</Text>
        {/if}
        {#each changes.files as file (file.path)}
          <ListItem active={current?.path === file.path} onclick={() => { picked = file.path; }}>
            <Stack direction="row" gap={2} align="center">
              <Text size="xs" tone="di">{t(`review.status.${file.status}`)}</Text>
              <Text size="sm" tone="tx" mono truncate>{fileLabel(file)}</Text>
              <Text size="xs" tone="ok" numeric>+{file.added}</Text>
              <Text size="xs" tone="err" numeric>−{file.removed}</Text>
            </Stack>
          </ListItem>
        {/each}
      </Sidebar>
      <Stack direction="column" grow>
        <Stack direction="column" gap={2} padding={3} grow>
          {#if current === null}
            <Text size="md" tone="di">{t("review.selectFile")}</Text>
          {:else}
            <Stack direction="row" gap={2} align="center">
              <Text size="md" tone="fg" mono truncate>{fileLabel(current)}</Text>
              <Text size="xs" tone="di">{t(`review.status.${current.status}`)}</Text>
            </Stack>
            {#if current.binary}
              <Text size="md" tone="di">{t("review.binary")}</Text>
            {:else if current.patch === ""}
              <Text size="md" tone="di">{t("review.noPatch")}</Text>
            {:else}
              <DiffView lines={patchLines(current.patch)} />
            {/if}
            {#if current.truncated}
              <Text size="xs" tone="warn">{t("review.truncatedFile")}</Text>
            {/if}
          {/if}
        </Stack>
        <Footer>
          <Stack direction="row" gap={2} align="center">
            <Icon glyph={GitBranch} size={12} tone="mu" />
            <Text size="xs" tone="mu" mono truncate>{shortHead(changes.head)}</Text>
            <Text size="xs" tone="di">→</Text>
            <Text size="xs" tone="di" mono truncate>{changes.base}</Text>
          </Stack>
        </Footer>
      </Stack>
    </Stack>
  {/if}
</Pane>
