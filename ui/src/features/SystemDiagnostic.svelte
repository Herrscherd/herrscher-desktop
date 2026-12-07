<script lang="ts">
import { useLocale } from "../i18n/context";
import { type DataColumn, DataTable, Dot, Stack, Text } from "../lib/ui";
import { type HealthCheck, stateLook } from "../model/health";
import { latencyText, noticeText, type SystemGroup } from "../model/system";

interface Props {
  group: SystemGroup;
}

let { group }: Props = $props();

const { t } = useLocale();
const look = $derived(stateLook(group.summary));
const columns = $derived<DataColumn[]>([
  { key: "check", label: t("system.col.check") },
  { key: "state", label: t("system.col.state") },
  { key: "latency", label: t("system.col.latency") },
  { key: "notes", label: t("system.col.notes") },
]);
</script>

{#snippet cell(check: HealthCheck, key: string)}
  {#if key === "check"}
    <Stack direction="row" gap={2} align="center">
      <Text size="sm" tone="tx">{check.name}</Text>
      {#if check.account !== ""}
        <Text size="xs" tone="di" mono>{check.account}</Text>
      {/if}
    </Stack>
  {:else if key === "state"}
    {@const checkLook = stateLook(check.state)}
    <Stack direction="row" gap={2} align="center">
      <Dot tone={checkLook.tone} />
      <Text size="sm" tone="mu">{t(checkLook.key)}</Text>
    </Stack>
  {:else if key === "latency"}
    <Text size="xs" tone="di" numeric>{latencyText(check.latencyNs, t) ?? ""}</Text>
  {:else}
    {@const detail = noticeText(check.detail, t)}
    {@const remedy = noticeText(check.remedy, t)}
    <Stack gap={1}>
      {#if detail !== null}
        <Text size="xs" tone="mu">{detail}</Text>
      {/if}
      {#if remedy !== null}
        <Text size="xs" tone="di">{remedy}</Text>
      {/if}
    </Stack>
  {/if}
{/snippet}

<Stack gap={2}>
  <Stack direction="row" gap={2} align="center">
    <Text weight={500}>{t(`system.group.${group.group}`)}</Text>
    <Dot tone={look.tone} />
    <Text size="sm" tone="mu">{t(look.key)}</Text>
  </Stack>
  <DataTable
    label={t(`system.group.${group.group}`)}
    {columns}
    rows={group.checks}
    rowKey={(check) => `${check.name}:${check.account}`}
    {cell}
  />
</Stack>
