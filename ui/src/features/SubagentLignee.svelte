<script lang="ts">
import { useLocale } from "../i18n/context";
import { Branch, Button, GitBranch, Icon, Indent, Spacer, Stack, SvgMark, Text, UsersGlyph } from "../lib/ui";
import { agentColorOf } from "../model/channel";
import { formatDollars } from "../model/format";
import type { SessionInfo } from "../model/overview";
import { type Session, statusTone, titleOf } from "../model/sessions";
import { lastFlags, launchedByText, lineageOf, runningFor } from "../model/subagents";
import { durationText } from "../model/time";
import { statusLook } from "./status";

interface Props {
  sessions: Session[];
  session: Session;
  info: SessionInfo | null;
  daemonNow: number | null;
  brand: string | null;
  onbringback: (name: string) => void;
  onstop: (name: string) => void;
}

let { sessions, session, info, daemonNow, brand, onbringback, onstop }: Props = $props();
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

function rootSubtitle(): string {
  return [t("subagents.lineage.session"), info?.model ?? ""].filter((part) => part !== "").join(", ");
}

function rowElapsed(row: Session): string {
  const elapsed = runningFor(row, daemonNow);
  return elapsed === null ? t(statusLook[row.status].label) : durationText(elapsed, t);
}
</script>

<Stack direction="column" gap={3} paddingCss="12px 14px" fid="sous-agents-lignee">
  <Stack direction="column">
    <Stack direction="row" align="center" gap={2} height={24} paddingX={2}>
      <Text size="xs" tone="di">{t("subagents.lineage")}</Text>
      <Spacer />
      <Text size="xs" tone="di" numeric>{t("subagents.lineageRunning", { count: running })}</Text>
    </Stack>
    {#each treeRows as row, index (row.session.name)}
      <Indent depth={row.depth}>
        <Branch child={row.depth > 0} last={lasts[index] ?? true}>
          <Stack direction="row" align="center" gap={2} height={40} paddingX={2} highlight={row.session.name === session.name}>
            <span class="avatar">
              {#if row.depth === 0 && brand !== null}
                <span class="tile principal"><SvgMark svg={brand} size={12} /></span>
              {:else}
                <span class="tile" style:background={agentColorOf(row.session.name)}>{row.session.name.charAt(0).toUpperCase()}</span>
              {/if}
              <span class="dot" data-tone={statusTone(row.session.status)}></span>
            </span>
            <span class="lines">
              <Text size="sm" fontSize="12.5px" tone={row.session.name === session.name ? "tx" : "mu"} truncate>
                {row.depth === 0 ? titleOf(row.session) : row.session.name}
              </Text>
              <Text size="xs" fontSize="11px" tone="di" truncate>
                {row.depth === 0 ? rootSubtitle() : row.session.task}
              </Text>
            </span>
            <Text size="xs" tone="di" numeric>{rowElapsed(row.session)}</Text>
          </Stack>
        </Branch>
      </Indent>
    {/each}
  </Stack>
  <Stack direction="column" gap={1}>
    <Text size="xs" tone="di">{t("subagents.detail.title")}</Text>
    {#if modelLine !== ""}
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di" width="92px">{t("subagents.detail.model")}</Text>
        <Text size="xs" tone="tx" truncate>{modelLine}</Text>
      </Stack>
    {/if}
    {#if launchedBy !== ""}
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di" width="92px">{t("subagents.detail.launchedBy")}</Text>
        <Text size="xs" tone="tx" truncate>{launchedBy}</Text>
      </Stack>
    {/if}
    {#if session.usage !== null}
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di" width="92px">{t("subagents.detail.tools")}</Text>
        <Text size="xs" tone="tx" truncate>{t(session.usage.toolCalls === 1 ? "subagents.calls.one" : "subagents.calls.many", { count: session.usage.toolCalls })}</Text>
      </Stack>
    {/if}
    {#if contextShare !== ""}
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di" width="92px">{t("subagents.detail.context")}</Text>
        <Text size="xs" tone="tx" numeric truncate>{contextShare}</Text>
      </Stack>
    {/if}
    {#if session.usage !== null}
      <Stack direction="row" gap={2}>
        <Text size="xs" tone="di" width="92px">{t("subagents.detail.cost")}</Text>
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
  {#if lineage !== null}
    <Stack direction="row" gap={2}>
      <Button variant="secondary" size="sm" onclick={() => onbringback(lineage.parent.name)}>{t("lineage.bringBack")}</Button>
      <Button variant="ghost" size="sm" label={t("lineage.stopLabel")} onclick={() => onstop(session.name)}>{t("lineage.stop")}</Button>
    </Stack>
  {/if}
</Stack>

<style>
  .avatar {
    position: relative;
    display: inline-flex;
    flex: none;
    width: 20px;
    height: 20px;
  }

  .tile {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 8px;
    color: var(--on-fg);
  }

  .principal {
    background: var(--claude-tile);
    box-shadow: inset 0 0 0 1px var(--claude-edge);
  }

  .dot {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--di);
    box-shadow: 0 0 0 2px var(--sb);
  }

  .dot[data-tone="info"] {
    background: var(--info);
  }

  .dot[data-tone="warn"] {
    background: var(--warn);
  }

  .lines {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }
</style>
