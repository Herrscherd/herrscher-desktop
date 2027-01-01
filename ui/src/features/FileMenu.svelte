<script lang="ts">
import { useLocale } from "../i18n/context";
import { CompletionPanel, FileText, Icon, Kbd, Listbox, ListboxOption, Spacer, Stack, Text } from "../lib/ui";
import { failureLead } from "../model/failure";
import { type PathPart, pathParts } from "../model/fileMention";
import type { Workspace } from "../model/workspace.svelte";
import type { FileCompletion } from "./fileCompletion.svelte";

interface Props {
  workspace: Workspace;
  completion: FileCompletion;
}

let { workspace, completion }: Props = $props();

const { t } = useLocale();
const read = $derived(completion.listing.read);
const query = $derived(completion.draft?.query ?? "");
const note = $derived.by(() => {
  if (completion.choices.length > 0) {
    return null;
  }
  if (read.failure !== null) {
    return t("mention.partial", { reason: failureLead(read.failure, t) });
  }
  if (!workspace.online) {
    return t("mention.offline");
  }
  return read.answered && !read.pending ? t("mention.noFile") : t("mention.readingFiles");
});
</script>

{#snippet part(piece: PathPart)}
  {#if piece.matched}<Text as="strong" fontSize="inherit" tone="fg">{piece.text}</Text>{:else}{piece.text}{/if}
{/snippet}

{#snippet option(path: string, index: number)}
  {@const parts = pathParts(path, query)}
  <ListboxOption
    id={completion.optionId(path)}
    {index}
    slim
    selected={false}
    fid="file-{index}"
    onchoose={() => completion.choose(path)}
  >
    <Icon glyph={FileText} size={14} tone="mu" />
    <Text fontSize="inherit" tone="mu" wrap="nowrap">{#each parts.name as piece}{@render part(piece)}{/each}</Text>
    <Text size="xs" tone="di" grow truncate>{#each parts.folder as piece}{@render part(piece)}{/each}</Text>
  </ListboxOption>
{/snippet}

<CompletionPanel fid="file-panel">
  <Stack direction="row" align="center" gap={2} paddingCss="var(--space-6) var(--space-8) var(--space-4)">
    <Text size="xs" tone="di" weight={500}>{t("surfaceMenu.files")}</Text>
    <Spacer />
  </Stack>
  <Listbox id={completion.listId} label={t("mention.filesLabel")} list={completion.list} maxHeight={320}>
    {#each completion.choices as path, index (path)}
      {@render option(path, index)}
    {/each}
  </Listbox>
  {#if read.truncated && completion.choices.length > 0}
    <Text as="p" size="sm" tone="di" paddingCss="var(--space-6) var(--space-8)">{t("surfacePanel.filesTruncated", { count: completion.choices.length })}</Text>
  {/if}
  {#if note !== null}
    <Text as="p" size="sm" tone="di" role="status" paddingCss="var(--space-6) var(--space-8)">{note}</Text>
  {/if}
  {#snippet footer()}
    <Stack direction="row" align="center" gap={1}>
      <Stack direction="row" gapCss="var(--space-6)"><Kbd>↑</Kbd><Kbd>↓</Kbd></Stack>{t("mention.navigate")}
    </Stack>
    <Stack direction="row" align="center" gap={1}><Kbd>↵</Kbd>{t("mention.insert")}</Stack>
  {/snippet}
</CompletionPanel>
