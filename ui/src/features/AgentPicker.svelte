<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  CircleDashed,
  Icon,
  Listbox,
  ListboxOption,
  Monogram,
  Picker,
  Stack,
  Text,
} from "../lib/ui";
import { MessageSquare } from "../lib/ui/icons";
import { type AgentOption, agentDetail } from "../model/agents";
import { vendorNames } from "../model/vendors";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  value?: string;
  agents: AgentOption[];
}

let { value = $bindable(""), agents }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);

interface Row {
  key: string;
  agent: AgentOption | null;
}

const rows = $derived<Row[]>([
  { key: "", agent: null },
  ...agents.map((agent) => ({ key: agent.name, agent })),
]);
const chosen = $derived(agents.find((agent) => agent.name === value) ?? null);
const triggerLabel = $derived(
  t("newSession.agentNamed", { name: chosen?.name ?? t("session.noAgent") }),
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(row: Row, close: () => void) {
  value = row.key;
  close();
}
</script>

<Picker
  chevronSize={12}
  label={t("newSession.agent")}
  triggerLabel={triggerLabel}
  bind:open
  width={380}
  align="start"
>
  {#snippet content()}
    {#if chosen === null}
      <Monogram glyph={MessageSquare} size="sm" tone="avatar" />
      {t("session.noAgent")}
    {:else}
      <AgentMonogram name={chosen.name} color={chosen.color} size={16} />
      {chosen.name}
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={t("newSession.agent")} tabbable>
      {#each rows as row, index (row.key)}
        <ListboxOption
          id={optionId(index)}
          {index}
          selected={row.key === value}
          roomy
          onchoose={() => choose(row, close)}
        >
          {#if row.agent === null}
            <Icon glyph={CircleDashed} size={14} tone="mu" />
            <Stack direction="column">
              <Text tone="fg" size="md" truncate dense>{t("session.noAgent")}</Text>
              <Text size="caption" tone="di" truncate dense>{t("newSession.noAgentDetail")}</Text>
            </Stack>
          {:else}
            <AgentMonogram name={row.agent.name} color={row.agent.color} />
            <Stack direction="column">
              <Text tone="fg" size="md" truncate dense>{row.agent.name}</Text>
              {#if agentDetail(row.agent, vendorName) !== ""}
                <Text size="caption" tone="di" truncate dense>{agentDetail(row.agent, vendorName)}</Text>
              {/if}
            </Stack>
          {/if}
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
