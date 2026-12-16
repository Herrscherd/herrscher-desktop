<script lang="ts">
import { useLocale } from "../i18n/context";
import { Branch, GitBranch, Icon, Indent, Spacer, Stack, Text, UsersGlyph } from "../lib/ui";
import { formatDollars } from "../model/format";
import type { SessionInfo } from "../model/overview";
import { type Session, statusTone, titleOf } from "../model/sessions";
import { lastFlags, launchedByText, lineageOf } from "../model/subagents";
import { statusLook } from "./status";

interface Props {
  sessions: Session[];
  session: Session;
  info: SessionInfo | null;
}

let { sessions, session, info }: Props = $props();
const { language, t } = useLocale();

const lineage = $derived(lineageOf(sessions, session.name));
const treeRows = $derived(lineage === null ? [] : [{ session: lineage.root, depth: 0 }, ...lineage.rows]);
const lasts = $derived(lastFlags(treeRows));
const running = $derived(treeRows.filter((row) => row.session.status === "running").length);
const launchedBy = $derived(launchedByText(sessions, session, language, t));
const contextShare = $derived(
  info === null || info.contextWindow <= 0
    ? ""
    : t("subagents.detail.contextShare", {
        percent: Math.round((info.contextTokens / info.contextWindow) * 100),
        window: `${Math.round(info.contextWindow / 1000)} k`,
      }),
);
const modelLine = $derived(info === null ? "" : [info.model, info.effort].filter((part) => part !== "").join(", "));
</script>

<aside class="side" aria-label={t("subagents.lineage")}>
  <div class="side-h"></div>
  <div class="side-sec" data-fid="sous-agents-lignee">
    <Stack direction="column" gap={3}>
      <Stack direction="row" align="center" gap={2}>
        <Icon glyph={UsersGlyph} size={13} tone="di" />
        <Text size="xs" tone="fg" weight={600}>{t("subagents.lineage")}</Text>
        <Spacer />
        <Text size="xs" tone="di" numeric>{t("subagents.lineageRunning", { count: running })}</Text>
      </Stack>
      <Stack direction="column">
        {#each treeRows as row, index (row.session.name)}
          <Indent depth={row.depth}>
            <Branch child={row.depth > 0} last={lasts[index] ?? true}>
              <Stack direction="row" align="center" gap={2} height={26}>
                <Icon glyph={statusLook[row.session.status].glyph} size={12} tone={statusTone(row.session.status)} />
                <Text size="xs" tone={row.session.name === session.name ? "tx" : "mu"} truncate>{titleOf(row.session)}</Text>
              </Stack>
            </Branch>
          </Indent>
        {/each}
      </Stack>
      <Stack direction="column" gap={1}>
        <Text size="xs" tone="di">{t("subagents.detail.title")}</Text>
        {#if modelLine !== ""}
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.model")}</Text>
            <Text size="xs" tone="tx" truncate>{modelLine}</Text>
          </Stack>
        {/if}
        {#if launchedBy !== ""}
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.launchedBy")}</Text>
            <Text size="xs" tone="tx" truncate>{launchedBy}</Text>
          </Stack>
        {/if}
        {#if session.usage !== null}
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.tools")}</Text>
            <Text size="xs" tone="tx" truncate>{t(session.usage.toolCalls === 1 ? "subagents.calls.one" : "subagents.calls.many", { count: session.usage.toolCalls })}</Text>
          </Stack>
        {/if}
        {#if contextShare !== ""}
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.context")}</Text>
            <Text size="xs" tone="tx" numeric truncate>{contextShare}</Text>
          </Stack>
        {/if}
        {#if session.usage !== null}
          <Stack direction="row" gap={2}>
            <Text size="xs" tone="di">{t("subagents.detail.cost")}</Text>
            <Text size="xs" tone="tx" numeric>{formatDollars(language, session.usage.cost)}</Text>
            <Text size="xs" tone="di" truncate>{t("subagents.detail.costHint")}</Text>
          </Stack>
        {/if}
      </Stack>
      {#if session.branch !== ""}
        <Stack direction="column" gap={1}>
          <Text size="xs" tone="di">{t("subagents.detail.git")}</Text>
          <Stack direction="row" align="center" gap={2}>
            <Icon glyph={GitBranch} size={12} tone="di" />
            <Text size="xs" tone="tx" mono truncate>{session.branch}</Text>
          </Stack>
        </Stack>
      {/if}
    </Stack>
  </div>
</aside>

<style>
  .side {
    flex: 0 0 344px;
    min-width: 0;
    border-left: 1px solid var(--line);
    background: var(--sb);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .side-h {
    height: 44px;
    border-bottom: 1px solid var(--line);
    flex-shrink: 0;
  }

  .side-sec {
    padding: 12px 14px;
    overflow: hidden;
  }
</style>
