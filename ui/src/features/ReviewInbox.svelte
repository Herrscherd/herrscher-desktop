<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Badge,
  Bot,
  Chip,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  EmptyState,
  GitPullRequest,
  Icon,
  IconButton,
  ListFilter,
  ListItem,
  Notice,
  PanelLeft,
  RefreshCw,
  Search,
  SearchField,
  SectionLabel,
  Segmented,
  Settings2,
  Sidebar,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentReview, type AgentReviewStanding, standingOf } from "../model/agentReview";
import type { AgentOption } from "../model/agents";
import type { DaemonResource } from "../model/daemonResource.svelte";
import { sectionState } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { filterByFields } from "../model/fuzzy";
import type { ChecksState } from "../model/pr";
import { projectMarkOf, projectMonogram } from "../model/projects";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import {
  type InboxEntry,
  type InboxTab,
  inboxGroups,
  inboxTabCount,
  offeredTabs,
} from "../model/reviewInbox";
import { type Session, titleOf } from "../model/sessions";
import { vendorNames } from "../model/vendors";
import type { Workspace } from "../model/workspace.svelte";
import AgentLogo from "./AgentLogo.svelte";

interface Props {
  workspace: Workspace;
  registry: Registry;
  inbox: DaemonResource<InboxEntry[]>;
  agents: AgentOption[];
  overlay: boolean;
  onhide: () => void;
}

interface Card {
  entry: InboxEntry;
  session: Session | null;
  title: string;
  project: string;
}

let { workspace, registry, inbox, agents, overlay, onhide }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
let picked = $state<InboxTab>("waiting");
let filtering = $state(false);
let query = $state("");
const entries = $derived(inbox.value ?? []);
const reading = $derived(sectionState(workspace.online, inbox.value, inbox.failure));
const tabs = $derived(offeredTabs(entries));
const tab = $derived(tabs.includes(picked) ? picked : "waiting");
const sessionsByName = $derived(new Map(workspace.sessions.map((session) => [session.name, session])));
const matching = $derived(
  filterByFields(entries, filtering ? query : "", (entry) => {
    const card = cardOf(entry);
    return [card.title, `#${entry.number}`, card.project, sessionTitle(card), entry.author];
  }),
);
const groups = $derived(inboxGroups(matching, tab));
const defaultReviewer = $derived(agents.find((agent) => agent.defaultReviewer === true) ?? null);

function cardOf(entry: InboxEntry): Card {
  const session = sessionsByName.get(entry.session) ?? null;
  return {
    entry,
    session,
    title: entry.title !== "" ? entry.title : session === null ? entry.session : titleOf(session),
    project: session?.project ?? "",
  };
}

function sessionTitle(card: Card): string {
  return card.session === null ? card.entry.session : titleOf(card.session);
}

function tabLabel(value: InboxTab): string {
  return value === "all" ? t("inbox.tab.all") : t(`inbox.tab.${value}`, { count: inboxTabCount(entries, value) });
}

function reviewText(review: AgentReview): string {
  const backend = agents.find((agent) => agent.name === review.agent)?.backend;
  const agent = backend === undefined ? review.agent : vendorName(backend);
  if (review.remarks === null) {
    return t("inbox.review.by", { agent });
  }
  if (review.remarks === 0) {
    return t("inbox.review.nothing");
  }
  return review.remarks === 1
    ? t("inbox.review.remarkOne", { agent })
    : t("inbox.review.remarks", { agent, count: review.remarks });
}

const reviewTones = {
  running: "info",
  approved: "ok",
  changes: "warn",
  failed: "err",
  stale: "neutral",
} as const satisfies Record<AgentReviewStanding, "info" | "ok" | "warn" | "err" | "neutral">;

const checksMarks = {
  none: null,
  unknown: null,
  passed: { glyph: CircleCheck, tone: "sage" },
  pending: { glyph: CircleDashed, tone: "info" },
  failed: { glyph: CircleX, tone: "ci-failed" },
  action_required: { glyph: CircleAlert, tone: "warn" },
} as const satisfies Record<ChecksState, { glyph: typeof CircleCheck; tone: "sage" | "info" | "ci-failed" | "warn" } | null>;

function choose(entry: InboxEntry) {
  workspace.select(entry.session);
  if (overlay) {
    onhide();
  }
}
</script>

{#snippet reviewLine(review: AgentReview, headSha: string)}
  {@const standing = standingOf(review, headSha)}
  <Stack direction="row" gapCss="var(--space-4)" align="center">
    <AgentLogo agent={review.agent} {agents} size={11} />
    <Text size="xs" tone="di" truncate>{reviewText(review)}</Text>
  </Stack>
  <Spacer />
  <Chip size="xs" tone={reviewTones[standing]}>{t(`inbox.state.${standing}`)}</Chip>
{/snippet}

{#snippet originLine(card: Card)}
  {#if card.entry.mine === false && card.entry.author !== ""}
    <Text size="xs" tone="di" truncate>{card.entry.author}</Text>
  {:else}
    <Stack direction="row" gapCss="var(--space-4)" align="center" minWidthCss="0">
      <Icon glyph={Bot} size={12} tone="agent" />
      <Text size="xs" tone="di" truncate>{sessionTitle(card)}</Text>
    </Stack>
  {/if}
  <Spacer />
  {#if card.entry.added !== null}
    <Text size="xs" tone="sage" numeric>+{card.entry.added}</Text>
  {/if}
  {#if card.entry.removed !== null}
    <Text size="xs" tone="ci-failed" numeric>−{card.entry.removed}</Text>
  {/if}
  {@const mark = checksMarks[card.entry.checks]}
  {#if mark !== null}
    <Icon glyph={mark.glyph} size={12} tone={mark.tone} label={t(`git.checksState.${card.entry.checks}`)} />
  {/if}
{/snippet}

{#snippet row(entry: InboxEntry, reviewed: boolean)}
  {@const card = cardOf(entry)}
  {@const active = entry.session === workspace.selectedName}
  <ListItem {active} onclick={() => choose(entry)}>
    <Stack direction="row" gapCss="var(--space-6)" align="center" height="var(--size-16)">
      <Badge text={projectMonogram(projectMarkOf(card.project, workspace.projects))} />
      <Text size="caption" tone="di" truncate>{card.project === "" ? t("session.noProject") : card.project}</Text>
      <Spacer />
      <Text size="caption" tone="di" numeric>#{entry.number}</Text>
    </Stack>
    <Text tone={active ? "title-active" : "title"} weight={active ? 500 : 400} lineHeight="var(--lh-19)" truncate>{card.title}</Text>
    <Stack direction="row" gapCss="var(--space-7)" align="center" height="var(--size-17)">
      {#if reviewed && entry.review !== null}
        {@render reviewLine(entry.review, entry.headSha)}
      {:else}
        {@render originLine(card)}
      {/if}
    </Stack>
  </ListItem>
{/snippet}

{#snippet defaultReviewerLine()}
  {#if defaultReviewer !== null}
    <AgentLogo agent={defaultReviewer.name} {agents} size={13} />
    <Text size="sm" tone="mu" truncate>{t("inbox.defaultReviewer", { agent: defaultReviewer.name })}</Text>
    <Spacer />
    <IconButton glyph={Settings2} size="sm" glyphSize={14} label={t("inbox.setReviewer")} onclick={() => registry.open(settingsRoute("bots"))} />
  {/if}
{/snippet}

<Sidebar
  label={t("inbox.label")}
  {overlay}
  headPadding="0 var(--space-8) 0 var(--space-14)"
  footPadding="0 var(--space-14)"
  footer={defaultReviewer === null ? undefined : defaultReviewerLine}
  fid="review-inbox"
>
  {#snippet header()}
    {#if overlay}
      <IconButton glyph={PanelLeft} size="sm" glyphSize={15} label={t("inbox.hide")} onclick={onhide} />
    {/if}
    <Text weight={600} tone="fg" fontSize="var(--fs-13-5)">{t("review.title")}</Text>
    <Spacer />
    <IconButton
      glyph={ListFilter}
      size="sm"
      glyphSize={15}
      label={t("inbox.filter")}
      active={filtering}
      onclick={() => {
        filtering = !filtering;
        query = "";
      }}
    />
    <IconButton glyph={RefreshCw} size="sm" glyphSize={14} label={t("inbox.refresh")} disabled={!workspace.online || inbox.pending} onclick={() => void inbox.reload()} />
  {/snippet}
  <Stack direction="row" paddingCss="0 var(--space-8) var(--space-8)">
    <Segmented
      label={t("inbox.tabs")}
      options={tabs.map((value) => ({ value, label: tabLabel(value) }))}
      value={tab}
      onselect={(value) => {
        picked = value;
      }}
    />
  </Stack>
  {#if filtering}
    <Stack direction="row" paddingCss="0 var(--space-8) var(--space-4)">
      <SearchField raised bind:value={query} label={t("inbox.searchLabel")} placeholder={t("inbox.search")} />
    </Stack>
  {/if}
  {#if inbox.failure !== null}
    <Stack padding={2}>
      <Notice lead={failureLead(inbox.failure, t)} detail={failureDetail(inbox.failure, t)} />
    </Stack>
  {:else if inbox.stale}
    <Stack padding={2}>
      <Notice lead={t("daemon.stale")} />
    </Stack>
  {/if}
  {#if reading === "loading"}
    <Stack paddingCss="var(--space-8) var(--space-14)">
      <Text size="sm" tone="di">{t("inbox.loading")}</Text>
    </Stack>
  {:else if reading === "offline"}
    <Stack paddingCss="var(--space-8) var(--space-14)">
      <Text size="sm" tone="di">{t("inbox.offline")}</Text>
    </Stack>
  {:else if inbox.value !== null && groups.length === 0}
    {#if query !== ""}
      <EmptyState glyph={Search} title={t("inbox.noMatch")} description={t("inbox.noMatchHint")} />
    {:else}
      <EmptyState glyph={GitPullRequest} title={t(`inbox.empty.${tab}`)} description={t("inbox.emptyHint")} />
    {/if}
  {:else}
    {#each groups as group, index (group.kind)}
      <Stack paddingCss={`var(--space-${index === 0 ? 8 : 12}) var(--space-14) var(--space-3)`}>
        <SectionLabel>{t(`inbox.group.${group.kind}`)}</SectionLabel>
      </Stack>
      {#each group.entries as entry (entry.session)}
        {@render row(entry, group.kind === "reviewed")}
      {/each}
    {/each}
  {/if}
</Sidebar>
