<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Monogram, Notice, Preformatted, Stack, Text } from "../lib/ui";
import { agentInitial } from "../model/agents";
import { loadApprovalRequests, loadConnectionJournal, loadConnectionShares } from "../model/creation";
import { daemonResource, readingOfListing } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import {
  type ApprovalRequest,
  approvalAnswerCommands,
  type ConnectionCall,
  type ConnectionShare,
  distinctRecipients,
  oldestRead,
  requestAge,
  shareKindKey,
  shareLevelKey,
  shareRemoveCall,
  staleKey,
} from "../model/privacy";
import { clockOfDay, elapsedText } from "../model/time";
import { callFailure } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsReload from "./SettingsReload.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const online = { online: () => daemonOnline };
const requests = daemonResource(() => loadApprovalRequests(language).then(readingOfListing), online);
const shares = daemonResource(() => loadConnectionShares(language).then(readingOfListing), online);
const journal = daemonResource(() => loadConnectionJournal(language), online);
let removing = $state<string | null>(null);
let removeFailure = $state<Failure | null>(null);

const pageReadAt = $derived(oldestRead([requests.readAt, shares.readAt, journal.readAt]));
const requestRows = $derived(requests.value ?? []);
const shareRows = $derived(shares.value ?? []);
const journalRows = $derived(journal.value?.calls ?? []);
const journalDenied = $derived(journal.value?.denied ?? 0);
const journalUnreadable = $derived(journal.value?.unreadable ?? 0);
const journalColumns = $derived<DataColumn[]>([
  { key: "when", label: t("privacy.journal.col.when"), width: "16%" },
  { key: "event", label: t("privacy.journal.col.event"), width: "84%" },
]);
const recipientCount = $derived(distinctRecipients(shareRows));
const recipientsHint = $derived(
  recipientCount === 0
    ? undefined
    : t(recipientCount === 1 ? "privacy.shares.recipients.one" : "privacy.shares.recipients.many", { count: recipientCount }),
);
const sharesCompactMaxWidth = 560;
const stale = $derived(staleKey(daemonOnline, pageReadAt !== null));
const shareColumns = $derived<DataColumn[]>([
  { key: "shared", label: t("privacy.shares.col.shared"), width: "38%", compactWidth: "44%" },
  { key: "target", label: t("privacy.shares.col.target"), width: "22%", compactWidth: "30%" },
  { key: "since", label: t("privacy.shares.col.since"), width: "26%", hideWhenCompact: true },
  { key: "action", label: "", width: "14%", compactWidth: "26%", align: "end" },
]);
const requestColumns = $derived<DataColumn[]>([
  { key: "id", label: t("privacy.col.identifier"), width: "14%" },
  { key: "tool", label: t("privacy.requests.col.tool"), width: "16%" },
  { key: "subject", label: t("privacy.requests.col.subject"), width: "36%" },
  { key: "session", label: t("privacy.requests.col.session"), width: "18%" },
  { key: "age", label: t("privacy.requests.col.age"), width: "16%" },
]);

async function reloadAll() {
  await Promise.all([requests.reload(), shares.reload(), journal.reload()]);
}

function journalEvent(call: ConnectionCall): string {
  const person = call.person === "" ? t("privacy.journal.someone") : call.person;
  return call.session === ""
    ? t("privacy.journal.eventNoSession", { person, connection: call.connection })
    : t("privacy.journal.event", { person, connection: call.connection, session: call.session });
}

async function removeShare(share: ConnectionShare) {
  removing = share.id;
  removeFailure = null;
  try {
    removeFailure = await callFailure(shareRemoveCall(share), language);
    if (removeFailure === null) {
      await reloadAll();
    }
  } catch (error) {
    removeFailure = { code: "request_invalid", detail: error instanceof Error ? error.message : String(error) };
  } finally {
    removing = null;
  }
}
</script>

{#snippet shareCell(share: ConnectionShare, key: string, compact: boolean)}
  {#if key === "shared"}
    <Stack direction="column" gap={1}>
      <Text size="md" tone="fg" truncate>{share.connection}</Text>
      <Text size="caption" tone="di" truncate>{t(shareKindKey(share.kind))}, {t(shareLevelKey(share.level))}</Text>
      {#if compact}
        <Text size="caption" tone="di" numeric truncate>{share.createdAt === null ? "" : formatDateTime(language, share.createdAt)}</Text>
      {/if}
    </Stack>
  {:else if key === "target"}
    <Stack direction="row" gap={2} align="center">
      <Monogram letter={agentInitial(share.target)} size="xxs" tone="avatar" tint="var(--title)" ring={false} />
      <Text size="md" tone="fg" truncate>{share.target}</Text>
    </Stack>
  {:else if key === "since"}
    <Text size="md" tone="di" numeric truncate>{share.createdAt === null ? "" : formatDateTime(language, share.createdAt)}</Text>
  {:else}
    <Button variant="ghost" size="sm" label={t("privacy.shares.removeNamed", { connection: share.connection, person: share.target })} disabled={removing !== null} onclick={() => removeShare(share)}>{t("privacy.shares.remove")}</Button>
  {/if}
{/snippet}

{#snippet journalCell(call: ConnectionCall, key: string)}
  {#if key === "when"}
    <Text size="xs" tone="di" numeric>{formatDateTime(language, call.time)}</Text>
  {:else}
    <Text size="md" tone="fg">{journalEvent(call)}</Text>
  {/if}
{/snippet}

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

<SettingsPage title={t("privacy.title")} description={t("privacy.intro")}>
  {#snippet actions()}
    <SettingsReload
      readAt={pageReadAt === null ? null : t("privacy.lastRead", { time: clockOfDay(pageReadAt, language) })}
      disabled={!daemonOnline}
      onreload={reloadAll}
    />
  {/snippet}
  {#if stale !== null}
    <Notice lead={t(stale)} />
  {/if}
  <SettingsSection title={t("privacy.shares.title")} hint={recipientsHint} description={t("privacy.shares.intro")}>
    <DaemonSection resource={shares} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        <Card bare>
          <DataTable
            fid="privacy-shares"
            rowHeight={52}
            label={t("privacy.shares.tableLabel")}
            compactMaxWidth={sharesCompactMaxWidth}
            columns={shareColumns}
            rows={shareRows}
            rowKey={(share) => share.id}
            cell={shareCell}
          />
        </Card>
        {#if removeFailure !== null}
          <Notice lead={failureLead(removeFailure, t)} detail={failureDetail(removeFailure, t)} />
        {/if}
        {#if shareRows.length === 0}
          <Text size="xs" tone="di">{t("privacy.shares.none")}</Text>
        {/if}
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <SettingsSection title={t("privacy.journal.title")} description={t("privacy.journal.intro")}>
    <DaemonSection resource={journal} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        {#if journalDenied > 0}
          <Text size="sm" tone="mu">
            {journalDenied === 1
              ? t("privacy.journal.denied.one", { count: journalDenied })
              : t("privacy.journal.denied.many", { count: journalDenied })}
          </Text>
        {/if}
        {#if journalUnreadable > 0}
          <Text size="sm" tone="mu">
            {journalUnreadable === 1
              ? t("privacy.journal.unreadable.one", { count: journalUnreadable })
              : t("privacy.journal.unreadable.many", { count: journalUnreadable })}
          </Text>
        {/if}
        <Card bare>
          <DataTable
            label={t("privacy.journal.tableLabel")}
            wrap
            compactWrap
            columns={journalColumns}
            rows={journalRows}
            rowKey={(call) => `${call.time}|${call.connection}|${call.person}|${call.session}`}
            cell={journalCell}
          />
        </Card>
        {#if journalRows.length === 0}
          <Text size="xs" tone="di">{t("privacy.journal.none")}</Text>
        {/if}
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <SettingsSection title={t("privacy.requests.title")} description={t("privacy.requests.intro")}>
    <DaemonSection resource={requests} loadingKey="privacy.loading" offlineKey="privacy.offline">
      {#snippet content()}
        <Card bare>
          <DataTable
            label={t("privacy.requests.tableLabel")}
            wrap
            compactWrap
            columns={requestColumns}
            rows={requestRows}
            rowKey={(request) => request.id}
            cell={requestCell}
          />
        </Card>
        {#if requestRows.length === 0}
          <Text size="xs" tone="di">{t("privacy.requests.none")}</Text>
        {:else}
          <Text size="xs" tone="di">{t("privacy.requests.hint")}</Text>
          <Preformatted text={approvalAnswerCommands(t)} />
        {/if}
      {/snippet}
    </DaemonSection>
  </SettingsSection>

  <Text size="sm" tone="di">{t("privacy.footer")}</Text>
</SettingsPage>
