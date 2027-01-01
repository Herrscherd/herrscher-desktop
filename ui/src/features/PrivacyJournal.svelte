<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, type DataColumn, DataTable, Text } from "../lib/ui";
import { type AccessEvent, accessEventKey } from "../model/privacySettings";
import { dayClock } from "../model/time";

interface Props {
  events: AccessEvent[] | null;
  denied: number;
  unreadable: number;
}

let { events, denied, unreadable }: Props = $props();

const { language, t } = useLocale();

const columns = $derived<DataColumn[]>([
  { key: "when", label: t("privacy.journal.col.when"), width: "16%", compactWidth: "28%" },
  { key: "event", label: t("privacy.journal.col.event"), width: "84%", compactWidth: "72%" },
]);

function who(event: AccessEvent): string {
  const name = event.person === "" ? t("privacy.journal.someone") : event.person;
  return event.targetKind === "team" ? t("privacy.journal.team", { name }) : name;
}

function sentence(event: AccessEvent): string {
  return t(accessEventKey(event), {
    who: who(event),
    subject: event.subject,
    minutes: event.minutes ?? 0,
  });
}
</script>

{#snippet journalCell(event: AccessEvent, key: string)}
  {#if key === "when"}
    <Text size="md" tone="di" wrap="nowrap">{event.time === null ? "" : dayClock(event.time, Date.now(), language, t)}</Text>
  {:else}
    <Text size="md" tone="tx">{sentence(event)}</Text>
  {/if}
{/snippet}

{#if events !== null}
  {#if denied > 0}
    <Text size="sm" tone="mu">{t(denied === 1 ? "privacy.journal.denied.one" : "privacy.journal.denied.many", { count: denied })}</Text>
  {/if}
  {#if unreadable > 0}
    <Text size="sm" tone="mu">{t(unreadable === 1 ? "privacy.journal.unreadable.one" : "privacy.journal.unreadable.many", { count: unreadable })}</Text>
  {/if}
  <Card bare fid="privacy-journal">
    <DataTable
      label={t("privacy.journal.tableLabel")}
      rowHeight={38}
      tightRows
      compactWrap
      {columns}
      rows={events}
      rowKey={(event) => `${event.time}|${event.person}|${event.event}|${event.subject}`}
      cell={journalCell}
    />
  </Card>
  {#if events.length === 0}
    <Text size="xs" tone="di">{t("privacy.journal.none")}</Text>
  {/if}
{/if}
