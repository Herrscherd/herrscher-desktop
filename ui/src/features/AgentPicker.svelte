<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import {
  Icon,
  Listbox,
  ListboxHeading,
  ListboxOption,
  MessageBubble,
  Monogram,
  Picker,
  Separator,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentOption, agentDetail, defaultAgentNameOf } from "../model/agents";
import { fixtureOverlay } from "../model/fixtureOverlay";
import { vendorNames } from "../model/vendors";
import AgentMonogram from "./AgentMonogram.svelte";

interface Props {
  value?: string;
  agents: AgentOption[];
}

let { value = $bindable(""), agents }: Props = $props();

const { t } = useLocale();
const vendorName = vendorNames();
const overlay = fixtureOverlay();
const uid = $props.id();
const listId = `${uid}-list`;
const noAgentIndex = 0;
let open = $state(false);

onMount(() => {
  open = overlay?.agentMenu ?? false;
});

const chosen = $derived(agents.find((agent) => agent.name === value) ?? null);
const defaultName = $derived(defaultAgentNameOf(agents));
const triggerLabel = $derived(
  t("newSession.agentNamed", { name: chosen?.name ?? t("session.noAgent") }),
);

function optionId(index: number): string {
  return `${uid}-option-${index}`;
}

function subtitleOf(agent: AgentOption): string {
  return agent.description === "" ? agentDetail(agent, vendorName) : agent.description;
}

function choose(name: string, close: () => void) {
  value = name;
  close();
}
</script>

{#snippet identity(name: string, subtitle: string)}
  <Stack direction="column" grow>
    <Text tone="fg" size="md" leading="tight" truncate>{name}</Text>
    {#if subtitle !== ""}
      <Text size="caption" tone="di" leading="tight" truncate>{subtitle}</Text>
    {/if}
  </Stack>
{/snippet}

{#snippet divider()}
  <Stack paddingCss="var(--space-4) var(--space-6)">
    <Separator />
  </Stack>
{/snippet}

<Picker
  label={t("newSession.agent")}
  {triggerLabel}
  fid="agent-popover"
  bind:open
  width={380}
  padded="roomy"
  headless
  snapped={false}
  chevronTone="faint"
  align="start"
>
  {#snippet content()}
    {#if chosen === null}
      <Monogram glyph={MessageBubble} size="sm" tone="avatar" />
      {t("session.noAgent")}
    {:else}
      <AgentMonogram name={chosen.name} color={chosen.color} avatar={chosen.avatar} frame={chosen.avatarFrame} size={16} />
      {chosen.name}
    {/if}
  {/snippet}
  {#snippet panel({ close })}
    <Listbox id={listId} label={t("newSession.agent")} tabbable>
      <ListboxOption
        id={optionId(noAgentIndex)}
        index={noAgentIndex}
        selected={value === ""}
        disabled={defaultName !== ""}
        roomy
        onchoose={() => choose("", close)}
      >
        <Monogram glyph={MessageBubble} glyphSize={16} tone="avatar" />
        {@render identity(
          t("session.noAgent"),
          defaultName === ""
            ? t("newSession.noAgentDetail")
            : t("newSession.noAgentBlocked", { name: defaultName }),
        )}
      </ListboxOption>
      {@render divider()}
      <ListboxHeading snug>{t("newSession.ownAgents")}</ListboxHeading>
      {#each agents as agent, position (agent.name)}
        {@const index = noAgentIndex + 1 + position}
        <ListboxOption
          id={optionId(index)}
          {index}
          selected={agent.name === value}
          roomy
          onchoose={() => choose(agent.name, close)}
        >
          <AgentMonogram name={agent.name} color={agent.color} avatar={agent.avatar} frame={agent.avatarFrame} letterSize="large" />
          {@render identity(agent.name, subtitleOf(agent))}
        </ListboxOption>
      {/each}
    </Listbox>
    {@render divider()}
    <Stack direction="row" gap={2} align="center" height="var(--size-30)" paddingCss="0 var(--space-10)">
      <Icon glyph={MessageBubble} size={12} tone="di" />
      <Text size="caption" tone="di" truncate>
        {defaultName === ""
          ? t("newSession.agentDefaultNone")
          : t("newSession.agentDefaultNamed", { name: defaultName })}
      </Text>
    </Stack>
  {/snippet}
</Picker>
