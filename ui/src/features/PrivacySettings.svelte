<script lang="ts">
import { untrack } from "svelte";
import { type Failure, outcomeFailure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Monogram, Notice, Preformatted, Stack, Text } from "../lib/ui";
import { agentInitial } from "../model/agents";
import { loadApprovalRequests, loadConnectionJournal, loadConnectionShares, loadDeviceListing } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Listing, Reading } from "../model/listing";
import {
  type ApprovalRequest,
  approvalAnswerCommands,
  type ConnectionCall,
  type ConnectionJournal,
  type ConnectionShare,
  certificateLook,
  type DeviceListing,
  type DeviceRow,
  devicePairCommand,
  devicePairingAnswerCommands,
  deviceRevokeCommand,
  deviceStatusLook,
  distinctRecipients,
  type PendingPairing,
  pageRead,
  requestAge,
  shareKindKey,
  shareLevelKey,
  shareRemoveCall,
  staleKey,
} from "../model/privacy";
import { clockOfDay, elapsedText } from "../model/time";
import { sendCall } from "../verbs/call";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
let access = $state<Reading<DeviceListing> | null>(null);
let requests = $state<Listing<ApprovalRequest> | null>(null);
let shares = $state<Listing<ConnectionShare> | null>(null);
let journal = $state<Reading<ConnectionJournal> | null>(null);
let lastRead = $state<number | null>(null);
let pairing = $state(false);
let removing = $state<string | null>(null);
let removeFailure = $state<Failure | null>(null);
const startLoad = latestRequests();

const deviceRows = $derived(access?.ok ? access.value.devices : []);
const requestRows = $derived(requests?.ok ? requests.items : []);
const shareRows = $derived(shares?.ok ? shares.items : []);
const journalRows = $derived(journal?.ok ? journal.value.calls : []);
const journalDenied = $derived(journal?.ok ? journal.value.denied : 0);
const journalUnreadable = $derived(journal?.ok ? journal.value.unreadable : 0);
const journalColumns = $derived<DataColumn[]>([
  { key: "when", label: t("privacy.journal.col.when"), width: "16%" },
  { key: "event", label: t("privacy.journal.col.event"), width: "84%" },
]);
const recipientCount = $derived(distinctRecipients(shareRows));
const sharesCompactMaxWidth = 700;
const stale = $derived(staleKey(daemonOnline, lastRead !== null));
const deviceColumns = $derived<DataColumn[]>([
  { key: "device", label: t("privacy.col.device"), width: "34%" },
  { key: "role", label: t("privacy.col.role"), width: "16%" },
  { key: "state", label: t("privacy.col.state"), width: "22%" },
  { key: "connection", label: t("privacy.col.connection"), width: "28%" },
]);
const shareColumns = $derived<DataColumn[]>([
  { key: "shared", label: t("privacy.shares.col.shared"), width: "44%", compactWidth: "60%" },
  { key: "target", label: t("privacy.shares.col.target"), width: "26%", compactWidth: "40%" },
  { key: "since", label: t("privacy.shares.col.since"), width: "16%", hideWhenCompact: true },
  { key: "action", label: "", width: "14%", hideWhenCompact: true },
]);
const requestColumns = $derived<DataColumn[]>([
  { key: "id", label: t("privacy.col.identifier"), width: "14%" },
  { key: "tool", label: t("privacy.requests.col.tool"), width: "16%" },
  { key: "subject", label: t("privacy.requests.col.subject"), width: "36%" },
  { key: "session", label: t("privacy.requests.col.session"), width: "18%" },
  { key: "age", label: t("privacy.requests.col.age"), width: "16%" },
]);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(
    startLoad,
    () =>
      Promise.all([
        loadDeviceListing(language),
        loadApprovalRequests(language),
        loadConnectionShares(language),
        loadConnectionJournal(language),
      ]).then(([devices, approvals, sharing, calls]) => ({ devices, approvals, sharing, calls })),
    ({ devices, approvals, sharing, calls }) => {
      access = devices;
      requests = approvals;
      shares = sharing;
      journal = calls;
      if (pageRead(devices, approvals, sharing)) {
        lastRead = Date.now();
      }
    },
  );
}

function journalEvent(call: ConnectionCall): string {
  const person = call.person === "" ? t("privacy.journal.someone") : call.person;
  return call.session === ""
    ? t("privacy.journal.eventNoSession", { person, connection: call.connection })
    : t("privacy.journal.event", { person, connection: call.connection, session: call.session });
}

function deviceLabel(device: DeviceRow): string {
  return device.name === "" ? t("privacy.device.unnamed") : device.name;
}

function pendingLabel(pending: PendingPairing): string {
  return pending.name === "" ? t("privacy.device.unnamed") : pending.name;
}

async function removeShare(share: ConnectionShare) {
  removing = share.id;
  removeFailure = null;
  try {
    removeFailure = outcomeFailure(await sendCall(shareRemoveCall(share), language));
    if (removeFailure === null) {
      await load();
    }
  } catch (error) {
    removeFailure = { code: "request_invalid", detail: error instanceof Error ? error.message : String(error) };
  } finally {
    removing = null;
  }
}
</script>

{#snippet deviceCell(device: DeviceRow, key: string)}
  {#if key === "device"}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="fg" weight={500} truncate>{deviceLabel(device)}</Text>
      <Text size="xs" tone="di" mono truncate>{device.id}</Text>
    </Stack>
  {:else if key === "role"}
    <Text size="sm" tone="mu" mono>{device.role}</Text>
  {:else if key === "state"}
    {@const status = deviceStatusLook(device.status)}
    {@const certificate = certificateLook(device.certificate)}
    <Stack direction="column" gap={1}>
      <Text size="xs" tone={status.tone}>{t(status.key)}</Text>
      <Text size="xs" tone={certificate.tone}>{t(certificate.key)}</Text>
      {#if device.certExpiresAt !== null}
        <Text size="xs" tone="di" numeric>{t("privacy.certificate.expiresAt", { time: formatDateTime(language, device.certExpiresAt) })}</Text>
      {/if}
    </Stack>
  {:else}
    <Stack direction="column" gap={1}>
      <Text size="xs" tone="di">{device.route === "local" ? t("privacy.route.local") : t("privacy.route.tailnet")}</Text>
      {#if device.login !== ""}
        <Text size="xs" tone="di" mono truncate>{device.login}</Text>
      {/if}
      {#if device.lastSeen !== null}
        <Text size="xs" tone="di" numeric>{t("privacy.lastSeen", { time: formatDateTime(language, device.lastSeen) })}</Text>
      {/if}
    </Stack>
  {/if}
{/snippet}

{#snippet shareCell(share: ConnectionShare, key: string, compact: boolean)}
  {#if key === "shared"}
    <Stack direction="column" gap={1}>
      <Text size="md" tone="fg">{share.connection}</Text>
      <Text size="caption" tone="di">{t(shareKindKey(share.kind))}, {t(shareLevelKey(share.level))}</Text>
      {#if compact}
        <Text size="caption" tone="di" numeric>{share.createdAt === null ? "" : formatDateTime(language, share.createdAt)}</Text>
        <Stack direction="row">
          {@render removeButton(share)}
        </Stack>
      {/if}
    </Stack>
  {:else if key === "target"}
    <Stack direction="row" gap={2} align="center">
      <Monogram letter={agentInitial(share.target)} size="xxs" tone="avatar" tint="var(--title)" ring={false} />
      <Text size="md" tone="fg">{share.target}</Text>
    </Stack>
  {:else if key === "since"}
    <Text size="md" tone="di" numeric truncate>{share.createdAt === null ? "" : formatDateTime(language, share.createdAt)}</Text>
  {:else}
    {@render removeButton(share)}
  {/if}
{/snippet}

{#snippet removeButton(share: ConnectionShare)}
  <Button variant="ghost" size="sm" disabled={removing !== null} onclick={() => removeShare(share)}>{t("privacy.shares.remove")}</Button>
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

<Stack direction="column" gap={6} paddingCss="var(--space-28) clamp(var(--space-16), 4vw, var(--space-40)) 0" maxWidthCss="var(--size-840)">
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg">{t("privacy.title")}</Text>
    <Text size="md" tone="mu">{t("privacy.intro")}</Text>
  </Stack>

  {#if stale !== null}
    <Notice lead={t(stale)} />
  {/if}
  <Stack direction="row" gap={3} align="center">
    {#if lastRead !== null}
      <Text size="xs" tone="di" numeric>{t("privacy.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
    {/if}
    <Button variant="ghost" size="sm" disabled={!daemonOnline} onclick={load}>{t("privacy.reload")}</Button>
  </Stack>

  <Stack direction="row" gap={3}>
    <Card>
      <Stack direction="column" gap={1}>
        <Text size="xs" tone="di" weight={500}>{t("privacy.shares.stat")}</Text>
        <Stack direction="row" gap={2} align="center">
          <Text size="kpi" weight={600} tone="fg" numeric>{shareRows.length}</Text>
          <Text size="sm" tone="di">{t("privacy.shares.statRecipients", { count: recipientCount })}</Text>
        </Stack>
      </Stack>
    </Card>
  </Stack>

  <Stack direction="column" gap={3}>
    <Stack direction="column" gap={1}>
      <Text as="h3" size="md" weight={500} tone="mu">{t("privacy.shares.title")}</Text>
      <Text size="sm" tone="di">{t("privacy.shares.intro")}</Text>
    </Stack>
    {#if shares === null}
      <Text tone="di">{daemonOnline ? t("privacy.loading") : t("privacy.offline")}</Text>
    {:else if !shares.ok}
      <Notice
        lead={failureLead(shares.failure, t)}
        detail={failureDetail(shares.failure, t)}
      />
    {:else}
      <DataTable
        label={t("privacy.shares.tableLabel")}
        wrap
        compactWrap
        compactMaxWidth={sharesCompactMaxWidth}
        columns={shareColumns}
        rows={shareRows}
        rowKey={(share) => share.id}
        cell={shareCell}
      />
      {#if removeFailure !== null}
        <Notice lead={failureLead(removeFailure, t)} detail={failureDetail(removeFailure, t)} />
      {/if}
      {#if shareRows.length === 0}
        <Text size="xs" tone="di">{t("privacy.shares.none")}</Text>
      {/if}
    {/if}
  </Stack>

  <Stack direction="column" gap={3}>
    <Stack direction="row" gap={3} align="start">
      <Stack direction="column" gap={1} grow>
        <Text as="h3" size="md" weight={500} tone="mu">{t("privacy.devices.title")}</Text>
        <Text size="sm" tone="di">{t("privacy.devices.intro")}</Text>
      </Stack>
      <Button variant="primary" size="sm" pressed={pairing} onclick={() => { pairing = !pairing; }}>{t("privacy.pair.open")}</Button>
    </Stack>
    {#if pairing}
      <Card>
        <Stack direction="column" gap={2}>
          <Text size="xs" tone="di">{t("privacy.pair.hint")}</Text>
          <Preformatted text={devicePairCommand(t)} />
        </Stack>
      </Card>
    {/if}
    {#if access === null}
      <Text tone="di">{daemonOnline ? t("privacy.loading") : t("privacy.offline")}</Text>
    {:else if !access.ok}
      <Notice
        lead={failureLead(access.failure, t)}
        detail={failureDetail(access.failure, t)}
      />
    {:else}
      {#if access.value.pending !== null}
        {@const pending = access.value.pending}
        <Card>
          <Stack direction="column" gap={2}>
            <Text weight={600}>{t("privacy.pending.title")}</Text>
            <Text size="sm" tone="mu">{t("privacy.pending.line", { name: pendingLabel(pending), role: pending.role })}</Text>
            <Text size="xs" tone="di" mono truncate>{pending.fingerprint}</Text>
            <Text size="xs" tone="di">{t("privacy.pending.hint")}</Text>
            <Preformatted text={devicePairingAnswerCommands(t)} />
          </Stack>
        </Card>
      {/if}
      <DataTable
        label={t("privacy.devices.tableLabel")}
        columns={deviceColumns}
        rows={deviceRows}
        rowKey={(device) => device.id}
        cell={deviceCell}
        wrap
        compactWrap
      />
      {#if access.value.devices.length === 0}
        <Text size="xs" tone="di">{t("privacy.devices.none")}</Text>
      {:else}
        <Text size="xs" tone="di">{t("privacy.devices.revoke.hint")}</Text>
        <Preformatted text={deviceRevokeCommand(t)} />
      {/if}
    {/if}
  </Stack>

  <Stack direction="column" gap={3}>
    <Stack direction="column" gap={1}>
      <Text as="h3" size="md" weight={500} tone="mu">{t("privacy.journal.title")}</Text>
      <Text size="sm" tone="di">{t("privacy.journal.intro")}</Text>
    </Stack>
    {#if journal === null}
      <Text tone="di">{daemonOnline ? t("privacy.loading") : t("privacy.offline")}</Text>
    {:else if !journal.ok}
      <Notice
        lead={failureLead(journal.failure, t)}
        detail={failureDetail(journal.failure, t)}
      />
    {:else}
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
      <DataTable
        label={t("privacy.journal.tableLabel")}
        wrap
        compactWrap
        columns={journalColumns}
        rows={journalRows}
        rowKey={(call) => `${call.time}|${call.connection}|${call.person}|${call.session}`}
        cell={journalCell}
      />
      {#if journalRows.length === 0}
        <Text size="xs" tone="di">{t("privacy.journal.none")}</Text>
      {/if}
    {/if}
  </Stack>

  <Stack direction="column" gap={3}>
    <Stack direction="column" gap={1}>
      <Text as="h3" size="md" weight={500} tone="mu">{t("privacy.requests.title")}</Text>
      <Text size="sm" tone="di">{t("privacy.requests.intro")}</Text>
    </Stack>
    {#if requests === null}
      <Text tone="di">{daemonOnline ? t("privacy.loading") : t("privacy.offline")}</Text>
    {:else if !requests.ok}
      <Notice
        lead={failureLead(requests.failure, t)}
        detail={failureDetail(requests.failure, t)}
      />
    {:else}
      <DataTable
        label={t("privacy.requests.tableLabel")}
        wrap
        compactWrap
        columns={requestColumns}
        rows={requestRows}
        rowKey={(request) => request.id}
        cell={requestCell}
      />
      {#if requests.items.length === 0}
        <Text size="xs" tone="di">{t("privacy.requests.none")}</Text>
      {:else}
        <Text size="xs" tone="di">{t("privacy.requests.hint")}</Text>
        <Preformatted text={approvalAnswerCommands(t)} />
      {/if}
    {/if}
  </Stack>

  <Text size="sm" tone="di">{t("privacy.footer")}</Text>
</Stack>
