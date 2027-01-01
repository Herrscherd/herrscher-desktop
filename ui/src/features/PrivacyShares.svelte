<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { type SharedItem, shareKindKey, shareLevelKey } from "../model/privacySettings";

interface Props {
  items: SharedItem[] | null;
  removing: string | null;
  removeFailure: { id: string; failure: Failure } | null;
  disabled: boolean;
  onremove: (item: SharedItem) => void;
}

let { items, removing, removeFailure, disabled, onremove }: Props = $props();

const { language, t } = useLocale();
let confirming = $state<string | null>(null);

const columns = $derived<DataColumn[]>([
  { key: "shared", label: t("privacy.shares.col.shared"), width: "44%", compactWidth: "50%" },
  { key: "target", label: t("privacy.shares.col.target"), width: "26%", compactWidth: "30%" },
  { key: "since", label: t("privacy.shares.col.since"), width: "16%", hideWhenCompact: true },
  { key: "action", label: "", width: "14%", compactWidth: "20%", align: "end" },
]);

function targetLine(item: SharedItem): string {
  return item.target.members === null
    ? item.target.name
    : t("privacy.shares.withMembers", { name: item.target.name, count: item.target.members });
}

function confirm(item: SharedItem) {
  confirming = null;
  onremove(item);
}
</script>

{#snippet shareCell(item: SharedItem, key: string)}
  {#if key === "shared"}
    <Stack direction="column" gap={0}>
      <Text size="md" tone="fg" truncate>{item.name}</Text>
      <Text size="caption" tone="di" truncate>{t(shareKindKey(item.kind))}, {t(shareLevelKey(item.level))}</Text>
    </Stack>
  {:else if key === "target"}
    <Text size="md" tone="fg" truncate>{targetLine(item)}</Text>
  {:else if key === "since"}
    <Text size="md" tone="di" numeric truncate>{item.since === null ? "" : formatDateTime(language, item.since)}</Text>
  {:else if confirming === item.id}
    <Stack direction="column" gap={1} align="end">
      <Button variant="danger" size="sm" label={t("privacy.shares.confirmNamed", { name: item.name, person: item.target.name })} disabled={removing !== null} onclick={() => confirm(item)}>{t("privacy.shares.confirm")}</Button>
      <Button variant="ghost" size="sm" label={t("privacy.shares.cancel")} onclick={() => (confirming = null)}>{t("privacy.shares.cancel")}</Button>
    </Stack>
  {:else}
    <Button variant="ghost" size="sm" label={t("privacy.shares.removeNamed", { connection: item.name, person: item.target.name })} disabled={disabled || removing !== null} onclick={() => (confirming = item.id)}>{t("privacy.shares.remove")}</Button>
  {/if}
{/snippet}

{#if items !== null}
  <Card bare fid="privacy-shares-card">
    <DataTable
      fid="privacy-shares"
      label={t("privacy.shares.tableLabel")}
      compactMaxWidth={560}
      rowHeight={38}
      tightRows
      {columns}
      rows={items}
      rowKey={(item) => item.id}
      cell={shareCell}
    />
  </Card>
  {#if removeFailure !== null}
    <Notice lead={failureLead(removeFailure.failure, t)} detail={failureDetail(removeFailure.failure, t)} />
  {/if}
  {#if items.length === 0}
    <Text size="xs" tone="di">{t("privacy.shares.none")}</Text>
  {/if}
{/if}
