<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, type DataColumn, DataTable, Preformatted, Text } from "../lib/ui";
import { type ApprovalRequest, approvalAnswerCommands, requestAge } from "../model/privacy";
import { elapsedText } from "../model/time";

interface Props {
  requests: ApprovalRequest[];
}

let { requests }: Props = $props();

const { t } = useLocale();

const columns = $derived<DataColumn[]>([
  { key: "id", label: t("privacy.col.identifier"), width: "14%" },
  { key: "tool", label: t("privacy.requests.col.tool"), width: "16%" },
  { key: "subject", label: t("privacy.requests.col.subject"), width: "36%" },
  { key: "session", label: t("privacy.requests.col.session"), width: "18%" },
  { key: "age", label: t("privacy.requests.col.age"), width: "16%" },
]);
</script>

{#snippet requestCell(request: ApprovalRequest, key: string)}
  {#if key === "id"}
    <Text size="xs" tone="fg" mono truncate>{request.id}</Text>
  {:else if key === "tool"}
    <Text size="sm" tone="fg" mono>{request.tool}</Text>
  {:else if key === "subject"}
    <Text size="xs" tone="mu" mono truncate>{request.subject}</Text>
  {:else if key === "session"}
    <Text size="xs" tone="di" mono truncate>{request.session}</Text>
  {:else}
    <Text size="xs" tone="di" numeric>{elapsedText(requestAge(request, Date.now()), t)}</Text>
  {/if}
{/snippet}

{#if requests.length > 0}
  <Card bare fid="privacy-requests">
    <DataTable
      label={t("privacy.requests.tableLabel")}
      wrap
      compactWrap
      {columns}
      rows={requests}
      rowKey={(request) => request.id}
      cell={requestCell}
    />
  </Card>
  <Text size="xs" tone="di">{t("privacy.requests.hint")}</Text>
  <Preformatted text={approvalAnswerCommands(t)} />
{/if}
