<script lang="ts">
import { useLocale } from "../i18n/context";
import { Badge, CompletionPanel, Icon, Kbd, Listbox, ListboxHeading, ListboxOption, Spacer, Stack, Text } from "../lib/ui";
import { failureLead } from "../model/failure";
import { inlineRuns } from "../model/markdown";
import { type Mentionable, mentionNote, numberParts, otherPlace } from "../model/mention";
import { projectMarkOf, projectMonogram } from "../model/projects";
import type { Session } from "../model/sessions";
import type { Workspace } from "../model/workspace.svelte";
import MentionCard from "./MentionCard.svelte";
import type { MentionCompletion } from "./mentionCompletion.svelte";
import { mentionGlyph } from "./mentionGlyph";
import RichRuns from "./RichRuns.svelte";

interface Props {
  workspace: Workspace;
  session: Session;
  completion: MentionCompletion;
}

let { workspace, session, completion }: Props = $props();

const { t } = useLocale();
const now = $derived(workspace.daemonNow ?? workspace.now);
const place = $derived(completion.draft?.place ?? null);
const query = $derived(completion.draft?.query ?? "");
const pulls = $derived(completion.choices.filter(({ kind }) => kind === "pull"));
const issues = $derived(completion.choices.filter(({ kind }) => kind === "issue"));
const elsewhere = $derived(otherPlace(completion.places, session.project));
const active = $derived(completion.active);
const mark = $derived(projectMarkOf(place?.project ?? "", workspace.projects));
const note = $derived.by(() => {
  const read = completion.read;
  if (read?.failure) {
    return t("mention.partial", { reason: failureLead(read.failure, t) });
  }
  if (completion.choices.length > 0) {
    return null;
  }
  if (read?.items) {
    return t("mention.empty");
  }
  return workspace.online ? t("mention.loading") : t("mention.offline");
});
</script>

{#snippet option(mentionable: Mentionable, index: number)}
  {@const shown = mentionGlyph(mentionable)}
  {@const parts = numberParts(mentionable.item.number, query)}
  {@const right = mentionNote(mentionable, completion.isOwn(mentionable), now, t)}
  <ListboxOption
    id={completion.optionId(mentionable)}
    {index}
    slim
    selected={false}
    fid="mention-{mentionable.item.number}"
    onchoose={() => completion.choose(mentionable)}
  >
    <Icon glyph={shown.glyph} size={14} tone={shown.tone} />
    <Text fontSize="inherit" tone="mu" weight={500} numeric minWidth="34px">#{parts.before}<Text as="strong" fontSize="inherit" tone="fg">{parts.match}</Text>{parts.after}</Text>
    <Text fontSize="inherit" grow truncate>{mentionable.item.title}</Text>
    {#if right !== null}
      <Text size="xs" tone="di" wrap="nowrap">{right}</Text>
    {/if}
  </ListboxOption>
{/snippet}

{#snippet card()}
  {#if active !== null}
    <MentionCard {workspace} {session} mentionable={active} own={completion.isOwn(active)} />
  {/if}
{/snippet}

<CompletionPanel fid="mention-panel" detailFid="mention-card" detail={active === null ? undefined : card}>
  <Stack direction="row" align="center" gap={2} paddingCss="var(--space-6) var(--space-8) var(--space-4)">
    <Text size="xs" tone="di" weight={500}>{pulls.length > 0 || issues.length === 0 ? t("mention.pulls") : t("mention.issues")}</Text>
    <Spacer />
    {#if place !== null}
      <Badge text={projectMonogram(mark)} size={14} fontSize="var(--fs-8)" />
      <Text size="xs" tone="di" truncate>{place.repo === "" ? place.name : place.repo}</Text>
    {/if}
  </Stack>
  <Listbox id={completion.listId} label={t("mention.label")} list={completion.list} maxHeight={320}>
    {#each pulls as pull, index (pull.item.number)}
      {@render option(pull, index)}
    {/each}
    {#if pulls.length > 0 && issues.length > 0}
      <ListboxHeading dense>{t("mention.issues")}</ListboxHeading>
    {/if}
    {#each issues as issue, index (issue.item.number)}
      {@render option(issue, pulls.length + index)}
    {/each}
  </Listbox>
  {#if note !== null}
    <Text as="p" size="sm" tone="di" role="status" paddingCss="var(--space-6) var(--space-8)">{note}</Text>
  {/if}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={1} fid="mention-navigate">
      <Stack direction="row" gapCss="var(--space-6)"><Kbd>↑</Kbd><Kbd>↓</Kbd></Stack>{t("mention.navigate")}
    </Stack>
    <Stack direction="row" align="center" gap={1}><Kbd>↵</Kbd>{t("mention.insert")}</Stack>
    {#if elsewhere !== null}
      <Stack direction="row" align="center" gap={1}><Kbd>Tab</Kbd>{t("mention.otherRepo")}</Stack>
      <Spacer />
      <Text size="xs" tone="di" fid="mention-example" wrap="nowrap"><RichRuns small parts={inlineRuns(t("mention.example", { token: `${elsewhere.name}#12` }))} /></Text>
    {/if}
  {/snippet}
</CompletionPanel>
