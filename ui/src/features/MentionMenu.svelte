<script lang="ts">
import { tick } from "svelte";
import { useLocale } from "../i18n/context";
import { Card, Listbox, ListboxHeading, ListboxOption, Notice, Stack, Text } from "../lib/ui";
import { stepActive } from "../model/listbox";
import {
  createMentionCache,
  filterMentions,
  insertMention,
  loadMentionSources,
  type MentionItem,
  type MentionSources,
  type MentionTrigger,
  mentionItems,
  mentionKeyAction,
  mentionTrigger,
} from "../model/mention";

interface Props {
  session: string;
  online: boolean;
  value?: string;
  field: HTMLTextAreaElement | undefined;
}

const mentionCacheMilliseconds = 60000;

let { session, online, value = $bindable(""), field }: Props = $props();

const { language, t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
const cached = createMentionCache(
  (name) => loadMentionSources(name, language),
  () => Date.now(),
  mentionCacheMilliseconds,
);

let trigger = $state<MentionTrigger | null>(null);
let sources = $state<MentionSources | null>(null);
let active = $state(-1);
let generation = 0;

const items = $derived<MentionItem[]>(
  sources === null || trigger === null ? [] : filterMentions(mentionItems(sources), trigger.query),
);
const activeId = $derived(active >= 0 && active < items.length ? optionId(active) : undefined);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function itemKey(item: MentionItem): string {
  return `${item.kind}-${item.number}`;
}

function close() {
  generation += 1;
  trigger = null;
  sources = null;
  active = -1;
}

async function load() {
  generation += 1;
  const request = generation;
  sources = null;
  if (!online) {
    return;
  }
  const loaded = await cached(session);
  if (request === generation) {
    sources = loaded;
  }
}

export function refresh() {
  const caret = field?.selectionStart ?? 0;
  const next = field === undefined ? null : mentionTrigger(field.value, caret);
  if (next === null) {
    close();
    return;
  }
  const opening = trigger === null;
  trigger = next;
  active = -1;
  if (opening) {
    void load();
  }
}

export function intercept(event: KeyboardEvent): boolean {
  if (trigger === null) {
    return false;
  }
  const action = mentionKeyAction(event.key, event.shiftKey, items.length);
  const chosen = items[active];
  if (action === null || (action === "choose" && chosen === undefined)) {
    return false;
  }
  event.preventDefault();
  if (action === "close") {
    close();
  } else if (action === "choose") {
    if (chosen !== undefined) {
      choose(chosen);
    }
  } else {
    active = stepActive(items.length, active, action);
  }
  return true;
}

function choose(item: MentionItem) {
  if (trigger === null) {
    return;
  }
  const inserted = insertMention(value, trigger, item.number);
  value = inserted.value;
  close();
  void tick().then(() => {
    field?.focus();
    field?.setSelectionRange(inserted.caret, inserted.caret);
  });
}

export function dismiss() {
  close();
}

const issuesFailure = $derived(sources !== null && !sources.issues.ok ? sources.issues.failure : null);
const pullRequestFailure = $derived(
  sources !== null && !sources.pullRequest.ok ? sources.pullRequest.failure : null,
);
const truncated = $derived(sources?.issues.ok && sources.issues.value.truncated);
const emptyMessage = $derived(
  trigger !== null && trigger.query.trim() === "" ? t("mentions.none") : t("mentions.noMatch"),
);
</script>

{#if trigger !== null}
  <Card label={t("mentions.label")}>
    {#snippet children()}
      <Stack direction="column" gap={2}>
        {#if !online}
          <Notice lead={t("mentions.offline")} />
        {:else if sources === null}
          <Text size="md" tone="mu">{t("mentions.loading")}</Text>
        {:else}
          {#if pullRequestFailure !== null}
            <Notice lead={t("mentions.prUnavailable")} detail={pullRequestFailure.detail} />
          {/if}
          {#if issuesFailure !== null}
            <Notice lead={t("mentions.issuesUnavailable")} detail={issuesFailure.detail} />
          {:else}
            {#if items.length > 0}
              <Listbox id={listId} label={t("mentions.label")} activeId={activeId}>
                {#each items as item, index (itemKey(item))}
                  {#if index === 0 || items[index - 1]?.kind !== item.kind}
                    <ListboxHeading>
                      {t(item.kind === "pullRequest" ? "mentions.headingPullRequest" : "mentions.headingIssues")}
                    </ListboxHeading>
                  {/if}
                  <ListboxOption
                    id={optionId(index)}
                    selected={false}
                    active={index === active}
                    onchoose={() => choose(item)}
                    onhover={() => {
                      active = index;
                    }}
                  >
                    <Text size="md" tone="di" mono>#{item.number}</Text>
                    <Text size="md" tone="fg" truncate>{item.title}</Text>
                  </ListboxOption>
                {/each}
              </Listbox>
            {:else}
              <Text size="md" tone="mu">{emptyMessage}</Text>
            {/if}
            {#if truncated}
              <Text size="xs" tone="di">{t("mentions.truncated")}</Text>
            {/if}
          {/if}
        {/if}
      </Stack>
    {/snippet}
  </Card>
{/if}
