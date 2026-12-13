<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  CircleDashed,
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  Monogram,
  Picker,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentOption, agentDetail, agentInitial } from "../model/agents";
import { initialActive, listboxKeyAction, stepActive } from "../model/listbox";

interface Props {
  value?: string;
  agents: AgentOption[];
}

let { value = $bindable(""), agents }: Props = $props();

const { t } = useLocale();
const uid = $props.id();
const listId = `${uid}-list`;
let open = $state(false);
let active = $state(-1);

interface Row {
  key: string;
  agent: AgentOption | null;
}

const rows = $derived<Row[]>([
  { key: "", agent: null },
  ...agents.map((agent) => ({ key: agent.name, agent })),
]);
const chosen = $derived(agents.find((agent) => agent.name === value) ?? null);
const selectedIndex = $derived(rows.findIndex((row) => row.key === value));
const activeId = $derived(active >= 0 && active < rows.length ? optionId(active) : undefined);
const triggerLabel = $derived(
  t("newSession.agentNamed", { name: chosen?.name ?? t("session.noAgent") }),
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function choose(row: Row, close: (restoreFocus: boolean) => void) {
  value = row.key;
  close(true);
}

function onkey(event: KeyboardEvent, close: (restoreFocus: boolean) => void) {
  if (event.target instanceof HTMLButtonElement) {
    return;
  }
  const action = listboxKeyAction(event.key);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "choose") {
    const row = rows[active];
    if (row !== undefined) {
      choose(row, close);
    }
    return;
  }
  active = stepActive(rows.length, active, action);
}
</script>

<Picker
  label={t("newSession.agent")}
  triggerLabel={triggerLabel}
  bind:open
  width={380}
  align="start"
  onopen={() => {
    active = initialActive(rows.length, selectedIndex);
  }}
  onkey={onkey}
>
  {#snippet content()}
    {#if chosen === null}
      <Icon glyph={CircleDashed} size={14} tone="mu" />
      {t("session.noAgent")}
    {:else}
      <Monogram letter={agentInitial(chosen.name)} size="sm" />
      {chosen.name}
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={t("newSession.agent")} tabbable {activeId}>
      {#each rows as row, index (row.key)}
        {#if index === 1}
          <ListboxHeading>{t("newSession.agentsHeading")}</ListboxHeading>
        {/if}
        <ListboxOption
          id={optionId(index)}
          selected={row.key === value}
          active={index === active}
          roomy
          onchoose={() => choose(row, close)}
          onhover={() => {
            active = index;
          }}
        >
          {#if row.agent === null}
            <Icon glyph={CircleDashed} size={14} tone="mu" />
            <Stack direction="column">
              <Text tone="fg" size="md" truncate>{t("session.noAgent")}</Text>
              <Text size="caption" tone="di" truncate>{t("newSession.noAgentDetail")}</Text>
            </Stack>
          {:else}
            <Monogram letter={agentInitial(row.agent.name)} />
            <Stack direction="column">
              <Text tone="fg" size="md" truncate>{row.agent.name}</Text>
              {#if agentDetail(row.agent) !== ""}
                <Text size="caption" tone="di" truncate>{agentDetail(row.agent)}</Text>
              {/if}
            </Stack>
          {/if}
        </ListboxOption>
      {/each}
    </Listbox>
  {/snippet}
</Picker>
