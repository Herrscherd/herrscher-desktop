<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Badge,
  Bot,
  CircleDot,
  GitPullRequest,
  Icon,
  IconButton,
  Laptop,
  ListItem,
  Marker,
  Pin,
  PinOff,
  RowWithAction,
  Server,
  Spacer,
  Stack,
  SvgMark,
  Text,
} from "../lib/ui";
import { sessionBadge } from "../model/groups";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { Registry } from "../model/registry.svelte";
import { pullRequestMarkOf, type Session, titleOf } from "../model/sessions";
import { isLive, threadRows } from "../model/threads";
import { vendorNames } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import GatewayMark from "./GatewayMark.svelte";
import SessionStatus from "./SessionStatus.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  session: Session;
  sessions: Session[];
  active: boolean;
  busy: boolean;
  pinned: boolean;
  onselect: (name: string) => void;
  ontogglepin: () => void;
}

let { workspace, registry, session, sessions, active, busy, pinned, onselect, ontogglepin }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
const project = $derived(session.project === "" ? t("session.noProject") : session.project);
const title = $derived(titleOf(session));
const badge = $derived(
  sessionBadge(session, workspace.signalsOf(session.name)),
);
const subagents = $derived(
  threadRows(sessions, session.name, (name) => workspace.signalsOf(name)).filter((row) => isLive(row.state) || row.session.stoppedWithTurn === true).length,
);
const hostLabel = $derived(session.host === "" ? t("fleet.host.local") : session.host);
const pullRequest = $derived(pullRequestMarkOf(session, badge.kind === "awaiting"));
const agentMark = $derived(registry.brandMark(session.agent));
const fid = (part: string) => `session-row-${session.name}-${part}`;
</script>

<RowWithAction overlay>
  {#snippet main()}
    <ListItem {active} blocked={workspace.online ? undefined : t("daemon.awaitingLink")} onclick={() => onselect(session.name)}>
      <Stack direction="row" gapCss="var(--space-6)" align="center" height="var(--size-16)">
        <Badge text={projectMonogram(projectMarkOf(session.project, workspace.projects))} />
        <Text size="caption" tone="di" truncate>{project}</Text>
        <Spacer />
        <SessionStatus {workspace} {session} {busy} />
      </Stack>
      <Text tone={active ? "title-active" : "title"} weight={active ? 500 : 400} lineHeight="var(--lh-19)" truncate>{title}</Text>
      <Stack direction="row" gapCss="var(--space-7)" align="center" height="var(--size-17)">
        {#if session.branch !== ""}
          <Stack grow basisCss="0" minWidthCss="0">
            <Text fid={fid("branch")} tone="di" fontSize="var(--fs-10-5)" mono truncate width="100%" minWidth="0">{session.branch}</Text>
          </Stack>
        {:else}
          <Spacer />
        {/if}
        {#if subagents > 0}
          <Marker fid={fid("agents")} tone="agent" text={String(subagents)}>
            {#snippet icon()}<Icon glyph={Bot} size={12} />{/snippet}
          </Marker>
        {/if}
        {#if pullRequest?.number}
          <Marker fid={fid("pr")} text={pullRequest.number}>
            {#snippet icon()}<Icon glyph={GitPullRequest} size={12} tone={pullRequest.tone} />{/snippet}
          </Marker>
        {/if}
        {#if session.pullRequest === null && session.openPullRequests !== undefined}
          {@const count = session.openPullRequests}
          <Marker fid={fid("pr")} text={`+${count}`}>
            {#snippet icon()}<Icon glyph={GitPullRequest} size={12} tone="sage" label={t(count === 1 ? "row.openPullRequests.one" : "row.openPullRequests.many", { count })} />{/snippet}
          </Marker>
        {/if}
        {#if session.issue !== null}
          <Marker fid={fid("issue")} text={`#${session.issue.number}`}>
            {#snippet icon()}<Icon glyph={CircleDot} size={12} tone="sage" />{/snippet}
          </Marker>
        {/if}
        {#each session.gateways as gateway (gateway)}
          <GatewayMark svg={registry.brandMark(gateway)} size={11} tone="di" label={t("gateway.named", { name: gateway })} />
        {/each}
        <Marker fid={fid("host")}>
          {#snippet icon()}
            <Icon glyph={session.host === "" ? Laptop : Server} size={12} label={hostLabel} title={hostLabel} />
          {/snippet}
        </Marker>
        {#if agentMark !== null}
          <SvgMark svg={agentMark} size={11} label={vendorName(session.agent)} />
        {/if}
      </Stack>
    </ListItem>
  {/snippet}
  {#snippet action()}
    <IconButton
      glyph={pinned ? PinOff : Pin}
      label={pinned ? t("session.unpin") : t("session.pin")}
      onclick={ontogglepin}
    />
  {/snippet}
</RowWithAction>
