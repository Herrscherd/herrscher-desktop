<script lang="ts">
import { useLocale } from "../i18n/context";
import { Badge, Checkbox, type DataColumn, DataTable, Stack, Text } from "../lib/ui";
import { type GatewayPlace, type PlaceFlow, placeFlows } from "../model/gatewayBoard";
import { type ProjectMark, projectMarkOf, projectMonogram } from "../model/projects";

interface Props {
  title: string;
  places: readonly GatewayPlace[];
  projects: readonly ProjectMark[];
  frozen: boolean;
  onflow: (project: string, flow: PlaceFlow, on: boolean) => void;
}

let { title, places, projects, frozen, onflow }: Props = $props();

const { t } = useLocale();
const columns = $derived<DataColumn[]>([
  { key: "project", label: t("gateways.column.project"), width: "24%", compactWidth: "var(--size-132)" },
  { key: "place", label: t("gateways.column.place"), width: "31%", compactWidth: "var(--size-220)" },
  ...placeFlows.map((flow) => ({ key: flow, label: t(`gateways.column.${flow}`), width: "15%", compactWidth: "var(--size-92)" })),
]);
</script>

{#snippet flowCell(row: GatewayPlace, flow: PlaceFlow | undefined)}
  {#if flow !== undefined}
    <Checkbox
      label={t(`gateways.flow.${flow}`, { project: row.project })}
      disabled={frozen}
      bind:checked={() => row[flow], (on) => onflow(row.project, flow, on)}
    />
  {/if}
{/snippet}

{#if places.length === 0}
  <Stack direction="row" align="center" minHeight="var(--size-36)" paddingCss="0 var(--space-14)" divided>
    <Text size="md" tone="di">{t("gateways.places.none")}</Text>
  </Stack>
{:else}
  <DataTable label={t("gateways.places", { name: title })} {columns} rows={places} rowKey={(row) => `${row.project} ${row.place}`} compactMaxWidth={600} divided>
    {#snippet cell(row: GatewayPlace, key: string)}
      {#if key === "project"}
        <Stack direction="row" align="center" gapCss="var(--space-8)">
          <Badge text={projectMonogram(projectMarkOf(row.project, projects))} size={16} />
          <Text size="md" truncate title={row.project}>{row.project}</Text>
        </Stack>
      {:else if key === "place"}
        <Text mono fontSize="var(--fs-11-5)" tone="title" truncate title={row.place}>{row.place}</Text>
      {:else}
        {@render flowCell(row, placeFlows.find((flow) => flow === key))}
      {/if}
    {/snippet}
  </DataTable>
{/if}
