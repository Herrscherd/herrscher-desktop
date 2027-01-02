<script lang="ts">
import { useLocale } from "../i18n/context";
import { ThreadGroup, ThreadLink } from "../lib/ui";
import { isLive, listedState, threadRows } from "../model/threads";
import type { Workspace } from "../model/workspace.svelte";
import ThreadMark from "./ThreadMark.svelte";

interface Props {
  workspace: Workspace;
  root: string;
  current: string | null;
  unfolded: boolean;
  found: ReadonlySet<string> | undefined;
  liveOnly: boolean;
  onthread: (root: string, name: string) => void;
}

let { workspace, root, current, unfolded, found, liveOnly, onthread }: Props = $props();

const { t } = useLocale();
const rows = $derived(
  threadRows(
    workspace.sessions,
    root,
    (name) => workspace.signalsOf(name),
    (state, name) => found?.has(name) === true || (unfolded && (!liveOnly || isLive(state))),
  ),
);
</script>

{#if rows.length > 0}
  <ThreadGroup label={t("subagents.threads")}>
    {#each rows as row (row.session.name)}
      <ThreadLink
        label={row.session.name}
        active={row.session.name === current}
        color={row.paint?.color}
        branch={{ depth: row.depth - 1, last: row.last }}
        blocked={workspace.online ? undefined : t("daemon.awaitingLink")}
        onclick={() => onthread(root, row.session.name)}
      >
        {#snippet trailing()}<ThreadMark state={listedState(row)} />{/snippet}
      </ThreadLink>
    {/each}
  </ThreadGroup>
{/if}
