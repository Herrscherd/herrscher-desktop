<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Card, type DataColumn, DataTable, Icon, LogoTile, Monogram, Notice, nativeIcons, Stack, Text } from "../lib/ui";
import { brandInitial } from "../model/agents";
import { failureDetail, failureLead } from "../model/failure";
import { formatDateTime } from "../model/format";
import { type SharedItem, shareKindKey, shareLevelKey } from "../model/privacySettings";
import { dayClock } from "../model/time";
import BrandMark from "./BrandMark.svelte";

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

function teamLine(item: SharedItem): string {
  return item.target.members === null
    ? t("privacy.shares.team", { name: item.target.name })
    : t("privacy.shares.teamWithMembers", { name: item.target.name, count: item.target.members });
}

function sharedTitle(item: SharedItem): string {
  if (item.kind === "session") {
    return t("privacy.shares.title.session", { name: item.name });
  }
  if (item.kind === "project") {
    return t("privacy.shares.title.project", { name: item.name });
  }
  return item.name;
}

function sharedGlyph(kind: string) {
  if (kind === "session") {
    return nativeIcons.terminal;
  }
  return kind === "project" ? nativeIcons["folder-git"] : nativeIcons.plug;
}

function confirm(item: SharedItem) {
  confirming = null;
  onremove(item);
}
</script>

{#snippet shareCell(item: SharedItem, key: string)}
  {#if key === "shared"}
    <Stack direction="row" gap={2} align="center">
      <LogoTile size={24}>
        {#if item.kind === "connection" && item.brand !== null}
          <BrandMark name={item.brand} size="mark" />
        {:else}
          <Icon glyph={sharedGlyph(item.kind)} size={13} strokeTone="mu" />
        {/if}
      </LogoTile>
      <Stack direction="column" gap={0}>
        <Text size="md" tone="fg" truncate>{sharedTitle(item)}</Text>
        <Text size="caption" tone="di" truncate>{t(shareKindKey(item.kind))}, {t(shareLevelKey(item.level))}</Text>
      </Stack>
    </Stack>
  {:else if key === "target"}
    <Stack direction="row" gap={2} align="center">
      {#if item.target.kind === "team"}
        <LogoTile size={24}>
          <Icon glyph={nativeIcons.users} size={13} strokeTone="mu" />
        </LogoTile>
        <Text size="md" tone="fg" truncate>{teamLine(item)}</Text>
      {:else}
        <Monogram letter={brandInitial(item.target.name)} size="xs" tone="avatar" />
        <Text size="md" tone="fg" truncate>{item.target.name}</Text>
      {/if}
    </Stack>
  {:else if key === "since"}
    <Text size="md" tone="di" numeric truncate title={item.since === null ? undefined : formatDateTime(language, item.since)}>{item.since === null ? "" : dayClock(item.since, Date.now(), language, t)}</Text>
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
