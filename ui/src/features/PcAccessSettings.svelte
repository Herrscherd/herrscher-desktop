<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, DashedNote, type DataColumn, DataTable, Preformatted, Stack, Text } from "../lib/ui";
import { loadDeviceListing } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDateTime } from "../model/format";
import {
  certificateLook,
  type DeviceRow,
  devicePairCommand,
  devicePairingAnswerCommands,
  deviceRevokeCommand,
  deviceRoleKey,
  deviceStatusLook,
  type PendingPairing,
} from "../model/privacy";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  daemonOnline: boolean;
}

let { daemonOnline }: Props = $props();

const { language, t } = useLocale();
const access = daemonResource(() => loadDeviceListing(language), { online: () => daemonOnline });
let pairing = $state(false);

const deviceColumns = $derived<DataColumn[]>([
  { key: "device", label: t("privacy.col.device"), width: "34%" },
  { key: "role", label: t("privacy.col.role"), width: "14%" },
  { key: "state", label: t("privacy.col.state"), width: "30%" },
  { key: "connection", label: t("privacy.col.connection"), width: "30%" },
]);

function roleLabel(role: string): string {
  const key = deviceRoleKey(role);
  return key === null ? role : t(key);
}

function deviceLabel(device: DeviceRow): string {
  return device.name === "" ? t("privacy.device.unnamed") : device.name;
}

function pendingLabel(pending: PendingPairing): string {
  return pending.name === "" ? t("privacy.device.unnamed") : pending.name;
}
</script>

{#snippet deviceCell(device: DeviceRow, key: string)}
  {#if key === "device"}
    <Stack direction="column" gap={1}>
      <Text size="sm" tone="fg" weight={500} truncate>{deviceLabel(device)}</Text>
      <Text size="xs" tone="di" mono truncate>{device.id}</Text>
    </Stack>
  {:else if key === "role"}
    <Text size="sm" tone="mu">{roleLabel(device.role)}</Text>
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

<ResourcePage title={t("settings.nav.pc-access")} description={t("privacy.devices.intro")} resource={access}>
  {#snippet actions()}
    <Button variant="outline" size="sm" pressed={pairing} onclick={() => { pairing = !pairing; }}>{t("privacy.pair.open")}</Button>
  {/snippet}
  {#snippet before()}
    {#if pairing}
      <Card>
        <Stack direction="column" gap={2}>
          <Text size="xs" tone="di">{t("privacy.pair.hint")}</Text>
          <Preformatted text={devicePairCommand(t)} />
        </Stack>
      </Card>
    {/if}
  {/snippet}
  {#snippet content(devices)}
    {#if devices.pending !== null}
      {@const pending = devices.pending}
      <Card>
        <Stack direction="column" gap={2}>
          <Text weight={600}>{t("privacy.pending.title")}</Text>
          <Text size="sm" tone="mu">{t("privacy.pending.line", { name: pendingLabel(pending), role: roleLabel(pending.role) })}</Text>
          <Text size="xs" tone="di" mono truncate>{pending.fingerprint}</Text>
          <Text size="xs" tone="di">{t("privacy.pending.hint")}</Text>
          <Preformatted text={devicePairingAnswerCommands(t)} />
        </Stack>
      </Card>
    {/if}
    {#if devices.devices.length === 0}
      <DashedNote>{t("privacy.devices.none")}</DashedNote>
    {:else}
      <Card bare>
        <DataTable
          fid="privacy-devices"
          rowHeight={72}
          label={t("privacy.devices.tableLabel")}
          columns={deviceColumns}
          rows={devices.devices}
          rowKey={(device) => device.id}
          cell={deviceCell}
          wrap
          compactWrap
        />
      </Card>
      <Text size="xs" tone="di">{t("privacy.devices.revoke.hint")}</Text>
      <Preformatted text={deviceRevokeCommand(t)} />
    {/if}
  {/snippet}
</ResourcePage>
