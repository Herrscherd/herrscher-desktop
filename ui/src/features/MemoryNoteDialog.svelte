<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Field, Notice, Preformatted, Spacer, Stack, Text, TextArea, TextField } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { changedText, type Memory, memoryTypeText, reachText } from "../model/memoryList";
import { type MemoryNote, openMemory } from "../model/memoryNote";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  memory: Memory;
  readsText: boolean;
  online: boolean;
  frozen: boolean;
  failure: Failure | null;
  onsave: (note: MemoryNote) => void;
  onforget: () => void;
  onclose: () => void;
}

let { memory, readsText, online, frozen, failure, onsave, onforget, onclose }: Props = $props();

const { language, t } = useLocale();
const opened = daemonResource(() => openMemory(memory.key, readsText, language), { online: () => online });
let edited = $state<Partial<Pick<MemoryNote, "title" | "body">>>({});
const stored = $derived(opened.value?.note ?? null);
const draft = $derived(stored === null ? null : { ...stored, ...edited });
const changed = $derived(draft !== null && (draft.title !== stored?.title || draft.body !== stored?.body));
const untitled = $derived(draft !== null && draft.title.trim() === "");
const facts = $derived(
  [
    memoryTypeText(memory.kind, t),
    reachText(memory, t),
    memory.recalls === null ? "" : t("memory.recalls", { count: memory.recalls }),
    memory.changedAt === null ? "" : changedText(memory.changedAt, Date.now(), t),
  ]
    .filter((fact) => fact !== "")
    .join(" · "),
);
</script>

<Dialog compact title={readsText ? t("memory.note.title") : memory.title} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    <Text as="p" size="sm" tone="di" numeric>{facts}</Text>
    {#if !readsText && memory.summary !== ""}
      <Text as="p" size="sm" tone="mu" wrap="words">{memory.summary}</Text>
    {/if}
    <DaemonSection resource={opened} loadingKey="memory.note.loading" offlineKey="memory.note.offline" lineSize="sm">
      {#snippet content(shown)}
        {#if draft !== null}
          <Stack gapCss="var(--space-12)">
            <Field variant="form" term={t("memory.note.name")}>
              <TextField
                label={t("memory.note.name")}
                placeholder={t("memory.note.name")}
                readonly={frozen}
                invalid={untitled}
                describedby="memory-note-problem"
                bind:value={() => draft.title, (title) => { edited = { ...edited, title }; }}
              />
            </Field>
            {#if untitled}
              <Text id="memory-note-problem" size="sm" tone="err" role="alert">{t("memory.note.noTitle")}</Text>
            {/if}
            <Field variant="form" term={t("memory.note.body")}>
              <TextArea framed label={t("memory.note.body")} placeholder={t("memory.note.bodyPlaceholder")} bind:value={() => draft.body, (body) => { edited = { ...edited, body }; }} />
            </Field>
          </Stack>
        {:else}
          <Stack gapCss="var(--space-8)">
            <Text as="p" size="sm" tone="mu">{t("memory.note.unreadable")}</Text>
            {#if shown.place}
              <Text size="sm" tone="di">{t("memory.note.place")}</Text>
              <Preformatted text={shown.place} />
            {/if}
          </Stack>
        {/if}
      {/snippet}
    </DaemonSection>
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" size="sm" disabled={frozen} onclick={onforget}>{t("memory.action.forget")}</Button>
    <Spacer />
    {#if draft === null}
      <Button variant="outline" size="sm" onclick={onclose}>{t("memory.note.close")}</Button>
    {:else}
      <Button variant="primary" size="sm" disabled={frozen || !changed || untitled} onclick={() => onsave({ ...draft, title: draft.title.trim() })}>{t("memory.note.save")}</Button>
    {/if}
  {/snippet}
</Dialog>
