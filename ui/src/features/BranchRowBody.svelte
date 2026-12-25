<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { FolderGit2, GitBranch, GitPullRequest, Icon, Stack, Text } from "../lib/ui";
import type { IconGlyph } from "../lib/ui/icons";
import type { Tone } from "../lib/ui/tone";
import type { BranchRow } from "../model/branchSuggestions";
import { formatDiskSize } from "../model/format";
import { inlineRuns } from "../model/markdown";
import { agoText, sinceText } from "../model/time";
import type { LocalBranch, WorktreeRow } from "../model/worktrees";
import BranchSpread from "./BranchSpread.svelte";

interface Props {
  row: BranchRow;
  defaultBranch: string;
  now: number;
  sessionTitle: (name: string) => string;
}

let { row, defaultBranch, now, sessionTitle }: Props = $props();

const { language, t } = useLocale();
const local = $derived(row.kind === "worktree" || row.kind === "local" ? row.local : null);
const merged = $derived(row.kind === "local" && local?.merged === true);
const mark = $derived(markOf(row));
const note = $derived(noteOf(row));

function markOf(shown: BranchRow): { glyph: IconGlyph; tone: Tone } {
  switch (shown.kind) {
    case "worktree":
      return { glyph: FolderGit2, tone: isHeld(shown.worktree) ? "info" : "mu" };
    case "pull":
      return { glyph: GitPullRequest, tone: "sage" };
    case "local":
      return { glyph: GitBranch, tone: shown.local?.merged === true ? "merged" : "mu" };
    case "default":
      return { glyph: GitBranch, tone: "mu" };
  }
}

function isHeld(worktree: WorktreeRow | null): boolean {
  return worktree !== null && worktree.session !== null;
}

function noteOf(shown: BranchRow): string {
  switch (shown.kind) {
    case "worktree":
      return worktreeNote(shown.worktree);
    case "pull":
      return pullNote(shown.pull);
    case "local":
      return localNote(shown.option.current, shown.local);
    case "default":
      return "";
  }
}

function worktreeNote(worktree: WorktreeRow | null): string {
  if (worktree === null) {
    return t("newSession.branchCheckedOutNote");
  }
  if (worktree.session !== null) {
    return t("newSession.branchUsedBy", { session: sessionTitle(worktree.session) });
  }
  const free =
    worktree.freeSince === null
      ? t("newSession.branchFree")
      : t("newSession.branchFreeSince", { since: sinceText(worktree.freeSince * 1000, now, t) });
  return joinedClauses([free, worktree.size === null ? "" : formatDiskSize(language, worktree.size)], t);
}

function pullNote({ number, author }: { number: number; author: string }): string {
  return joinedClauses([
    `#${number}`,
    author === "" ? "" : t("newSession.branchBy", { author }),
    t("newSession.branchFetch"),
  ], t);
}

function localNote(current: boolean, branch: LocalBranch | null): string {
  if (branch?.merged === true) {
    return "";
  }
  return joinedClauses([
    t(current ? "newSession.branchCurrent" : "newSession.branchYours"),
    branch === null || branch.lastCommit <= 0 ? "" : agoText(branch.lastCommit * 1000, now, t),
  ], t);
}
</script>

<Icon glyph={mark.glyph} size={14} tone={mark.tone} />
<Stack direction="column" grow>
  <Text fid={`branch-${row.name}`} tone="tx" size="sm" mono fontSize="var(--fs-12)" leading="tight" truncate>{row.name}</Text>
  {#if merged}
    <Text size="xs" tone="di" leading="tight" truncate>
      {#each inlineRuns(t("newSession.branchMerged", { base: defaultBranch })) as run, index (index)}{#if run.kind === "strong"}<Text size="xs" tone="agent-soft" leading="tight">{run.text}</Text>{:else}{run.text}{/if}{/each}
    </Text>
  {:else if note !== ""}
    <Text size="xs" tone="di" leading="tight" truncate>{note}</Text>
  {/if}
</Stack>
{#if row.kind === "pull"}
  <Text size="xs" tone="di" numeric>#{row.pull.number}</Text>
{:else if local !== null}
  <BranchSpread branch={local} />
{/if}
