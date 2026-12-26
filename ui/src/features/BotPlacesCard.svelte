<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, type DataColumn, DataTable, Hash, Plus, Popover, Select, Stack, Text, TextField } from "../lib/ui";
import type { BotPlace } from "../model/agentBot";
import type { AgentValues } from "../model/agentFields";
import { replyLabel, replyRules } from "../model/agentProfile";
import BotCard from "./BotCard.svelte";

interface Props {
  places: readonly BotPlace[];
  values: AgentValues;
  adding: boolean;
  problem: string | null;
  onreply: (reply: string) => void;
  onadd: ((place: string) => Promise<boolean>) | null;
}

let { places, values, adding, problem, onreply, onadd }: Props = $props();

const { t } = useLocale();
let open = $state(false);
let place = $state("");
const replies = $derived([{ label: null, options: replyRules.map((rule) => ({ value: rule, label: replyLabel(rule, t) })) }]);
const columns = $derived<DataColumn[]>([
  { key: "name", label: t("agents.bots.column.channel"), width: "30%" },
  { key: "trigger", label: t("agents.bots.column.trigger"), width: "28%" },
  { key: "who", label: t("agents.bots.column.who"), width: "24%" },
  { key: "reply", label: t("agents.bots.column.reply") },
]);

function textOf(row: BotPlace, key: string): string {
  switch (key) {
    case "name":
      return row.name;
    case "trigger":
      return row.trigger;
    case "who":
      return row.who;
    default:
      return row.reply;
  }
}

async function add() {
  if (onadd !== null && (await onadd(place.trim()))) {
    place = "";
    open = false;
  }
}
</script>

<BotCard title={t("agents.bots.channels")} glyph={Hash}>
  {#snippet trail()}
    <Popover {open} label={t("agents.bots.placeAdd")} align="end" width={320} padded="roomy" headless fixed onclose={() => { open = false; }}>
      {#snippet trigger()}
        <Button variant="ghost" size="sm" loose icon={Plus} iconSize={12} popup="dialog" expanded={open} onclick={() => { open = !open; }}>{t("agents.bots.column.channel")}</Button>
      {/snippet}
      <Stack direction="column" gapCss="var(--space-10)">
        <Stack direction="column" gapCss="var(--space-6)">
          <Text size="xs" tone="di">{t("agents.field.reply")}</Text>
          <Select framed width="100%" bind:value={() => values.reply, onreply} label={t("agents.field.reply")} groups={replies} />
        </Stack>
        {#if onadd === null}
          <Text as="p" size="xs" tone="di">{t("agents.bots.placeUnavailable")}</Text>
        {:else}
          <Stack direction="column" gapCss="var(--space-6)">
            <Text size="xs" tone="di">{t("agents.bots.placeAdd")}</Text>
            <Stack direction="row" align="center" gapCss="var(--space-8)">
              <TextField airy bind:value={place} label={t("agents.bots.placeName")} placeholder={t("agents.bots.placePlaceholder")} />
              <Button variant="primary" size="sm" loose disabled={adding || place.trim() === ""} onclick={() => void add()}>{t("agents.bots.placeSave")}</Button>
            </Stack>
          </Stack>
          {#if problem !== null}
            <Text as="p" size="sm" tone="err" role="alert" wrap="anywhere">{problem}</Text>
          {/if}
        {/if}
      </Stack>
    </Popover>
  {/snippet}
  {#if places.length === 0}
    <Stack minHeight="var(--size-36)" direction="row" align="center">
      <Text size="sm" tone="di">{t("agents.bots.noChannel")}</Text>
    </Stack>
  {:else}
    <Stack direction="column" marginCss="var(--space-2) calc(var(--space-8) * -1) var(--space-4)">
      <DataTable label={t("agents.bots.channels")} {columns} rows={places} rowKey={(row) => String(places.indexOf(row))} compactMaxWidth={0} rowHeight={34} tightRows head="slim">
        {#snippet cell(row: BotPlace, key: string)}
          <Text tone={row.answers ? (key === "name" ? "fg" : "mu") : "di"} size="md" truncate>{textOf(row, key)}</Text>
        {/snippet}
      </DataTable>
    </Stack>
  {/if}
</BotCard>
