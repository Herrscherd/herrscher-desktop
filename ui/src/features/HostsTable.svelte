<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActionMenu, ArrowRightLeft, Card, type DataColumn, DataTable, type IconGlyph, Play, RefreshCw, Share2, Stack, Text, TrashGlyph, UsersRound, Wrench } from "../lib/ui";
import { type HostAction, hostActions } from "../model/hostActions";
import { type HostRow, sessionsLabel } from "../model/hosts";
import BrandMark from "./BrandMark.svelte";
import HostIdentity from "./HostIdentity.svelte";
import HostLoad from "./HostLoad.svelte";

interface Props {
  hosts: readonly HostRow[];
  shown: string;
  daemonOnline: boolean;
  frozen: boolean;
  onaction: (host: HostRow, action: HostAction) => void;
}

let { hosts, shown, daemonOnline, frozen, onaction }: Props = $props();

const { t } = useLocale();
const columns = $derived<DataColumn[]>([
  { key: "host", label: t("hosts.col.host"), labelInset: "calc(var(--space-14) + var(--space-40))" },
  { key: "load", label: t("hosts.col.load"), width: "var(--size-162)", labelInset: "var(--space-4)", hideWhenCompact: true },
  { key: "sessions", label: t("hosts.col.sessions"), width: "var(--size-76)", align: "end", labelInset: "var(--space-8)", hideWhenCompact: true },
  { key: "providers", label: t("hosts.col.providers"), width: "var(--size-76)", align: "end", labelInset: "var(--space-8)", hideWhenCompact: true },
  { key: "actions", label: "", width: "var(--space-40)", align: "end", hideWhenCompact: true },
]);
const glyphs: Record<HostAction, IconGlyph> = {
  start: Play,
  check: RefreshCw,
  accounts: UsersRound,
  move: ArrowRightLeft,
  share: Share2,
  provision: Wrench,
  remove: TrashGlyph,
};
</script>

{#snippet sessions(host: HostRow)}
  {#if host.sessions !== null}
    <Text size="sm" tone="mu" numeric wrap="nowrap">{sessionsLabel(host, host.sessions)}</Text>
  {/if}
{/snippet}

{#snippet providers(host: HostRow)}
  <Stack direction="row" gapCss="var(--space-4)" align="center" justify="end">
    {#each host.providers as provider (provider)}
      <BrandMark name={provider} size="mark" />
    {/each}
  </Stack>
{/snippet}

{#snippet menu(host: HostRow)}
  <ActionMenu
    fixed
    size="sm"
    glyphSize={14}
    width={260}
    label={t("hosts.actions.label", { name: host.name })}
    actions={hostActions(host).map((action) => ({
      label: t(`hosts.action.${action}`),
      glyph: glyphs[action],
      disabled: frozen,
      onselect: () => onaction(host, action),
    }))}
  />
{/snippet}

{#snippet cell(host: HostRow, key: string, compact: boolean)}
  {#if key === "host"}
    <Stack gapCss="var(--space-8)">
      <HostIdentity {host} {daemonOnline} />
      {#if compact}
        <Stack direction="row" gapCss="var(--space-12)" align="center" wrap>
          <Stack basisCss="var(--size-150)"><HostLoad {host} {daemonOnline} /></Stack>
          {@render sessions(host)}
          {@render providers(host)}
          <Stack direction="row" justify="end" grow>{@render menu(host)}</Stack>
        </Stack>
      {/if}
    </Stack>
  {:else if key === "load"}
    <HostLoad {host} {daemonOnline} />
  {:else if key === "sessions"}
    {@render sessions(host)}
  {:else if key === "providers"}
    {@render providers(host)}
  {:else}
    {@render menu(host)}
  {/if}
{/snippet}

<Card bare clip>
  <DataTable
    fid="hosts-table"
    head="tinted"
    label={t("hosts.tableLabel")}
    {columns}
    rows={hosts}
    rowKey={(host) => host.name}
    rowFid={(host) => `host-row-${host.name}`}
    selectedKey={shown}
    compactMaxWidth={640}
    rowHeight={56}
    {cell}
  />
</Card>
