<script lang="ts">
import { useLocale } from "../i18n/context";
import { ArrowUp, Chip, CircleDot, GitBranch, Icon, type IconGlyph, Spacer, Stack, Text, type Tone } from "../lib/ui";
import { checkMarkOf, checkShownText } from "../model/checkLabel";
import { daemonResource } from "../model/daemonResource.svelte";
import { type Mentionable, mentionStanding } from "../model/mention";
import { checksTone } from "../model/pr";
import { loadSessionGit } from "../model/sessionGit";
import type { Session } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import { checkGlyphs, checkTones } from "./checkMarks";
import { mentionGlyph } from "./mentionGlyph";

interface Props {
  workspace: Workspace;
  session: Session;
  mentionable: Mentionable;
  own: boolean;
}

let { workspace, session, mentionable, own }: Props = $props();

const { language, t } = useLocale();
const standing = $derived(mentionStanding(mentionable));
const shown = $derived(mentionGlyph(mentionable));
const ownPull = $derived(own && mentionable.kind === "pull");
const branch = $derived(mentionable.kind === "pull" ? mentionable.item.head : "");
const recorded = $derived(ownPull ? workspace.pullRequests[session.name] : undefined);
const startedChecks = $derived(
  recorded?.kind === "loaded" && recorded.checks.kind === "loaded"
    ? recorded.checks.checks.filter((check) => checkMarkOf(check) !== "queued")
    : [],
);
const listedChecks = $derived(
  !ownPull && mentionable.kind === "pull" && standing !== "merged" && standing !== "closed"
    ? (mentionable.item.checks ?? null)
    : null,
);
const tasks = $derived(mentionable.kind === "issue" ? mentionable.item.tasks : null);
const git = daemonResource(() => loadSessionGit(session.name, language), {
  online: () => workspace.online && ownPull,
  key: () => session.name,
});
const unpushed = $derived(ownPull ? (git.value?.ahead ?? 0) : 0);

$effect(() => {
  if (ownPull && workspace.online && recorded === undefined) {
    void workspace.loadPullRequest(session.name);
  }
});
</script>

{#snippet line(glyph: IconGlyph, tone: Tone, text: string, right: string | null)}
  <Stack direction="row" align="center" gap={2}>
    <Icon {glyph} size={13} {tone} />
    <Text size="sm" tone="mu" grow truncate>{text}</Text>
    {#if right !== null}
      <Text size="xs" tone="di" wrap="nowrap">{right}</Text>
    {/if}
  </Stack>
{/snippet}

<Stack direction="row" align="center" gap={2}>
  <Icon glyph={shown.glyph} size={14} tone={shown.tone} />
  <Chip tone={standing === "open" ? "ok" : standing === "draft" ? "agent" : "neutral"}>{t(`mention.standing.${standing}`)}</Chip>
  <Spacer />
  <Text size="xs" tone="di" numeric>#{mentionable.item.number}</Text>
</Stack>
<Text as="div" tone="fg" weight={500} lineHeight="1.4" fid="mention-title">{mentionable.item.title}</Text>
{#if branch !== ""}
  <Stack direction="row" align="center" gap={1}>
    <Icon glyph={GitBranch} size={12} tone="di" />
    <Text size="xs" tone="di" mono truncate fid="mention-branch">{branch}</Text>
  </Stack>
{/if}
{#if startedChecks.length > 0 || listedChecks !== null || tasks !== null || unpushed > 0}
  <Stack direction="column" gapCss="var(--space-6)" paddingCss="var(--space-2) 0 0" fid="mention-checks">
    {#each startedChecks as check, index (index)}
      {@const mark = checkMarkOf(check)}
      {@render line(checkGlyphs[mark], checkTones[mark], check.name, mark === "passed" ? null : checkShownText(check, t, language))}
    {/each}
    {#if listedChecks !== null}
      {@const mark = listedChecks === "passed" ? "passed" : listedChecks === "failed" ? "failed" : listedChecks === "pending" ? "running" : "neutral"}
      {@render line(checkGlyphs[mark], checksTone(listedChecks), t(`review.checksChip.${listedChecks}`), null)}
    {/if}
    {#if tasks !== null}
      {@render line(CircleDot, "di", t("newSession.issueTasks", { done: tasks.done, total: tasks.total }), null)}
    {/if}
    {#if unpushed > 0}
      {@render line(ArrowUp, "mu", t(unpushed === 1 ? "mention.unpushed.one" : "mention.unpushed.many", { count: unpushed }), null)}
    {/if}
  </Stack>
{/if}
{#if mentionable.item.sentInFull === true}
  <Spacer />
  <Text as="div" tone="di" fontSize="var(--fs-11-5)" lineHeight="1.5" fid="mention-sent">{t("mention.sentInFull")}</Text>
{/if}
