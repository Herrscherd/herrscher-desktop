<script lang="ts">
import { ListItem, Stack, Text } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import AgentMonogram from "./AgentMonogram.svelte";
import BrandMark from "./BrandMark.svelte";

interface Props {
  agent: AgentOption;
  activity: string;
  active: boolean;
  onpick: () => void;
}

let { agent, activity, active, onpick }: Props = $props();
</script>

<ListItem roomy {active} onclick={onpick}>
  <Stack direction="row" gap={2} align="center">
    <AgentMonogram name={agent.name} color={agent.color} avatar={agent.avatar} frame={agent.avatarFrame} />
    <Stack direction="column" grow>
      <Stack direction="row" gap={2} align="center">
        <Stack grow>
          <Text tone="fg" fontSize="var(--fs-12-5)" lineHeight="1.3" weight={500} truncate>{agent.name}</Text>
        </Stack>
        <BrandMark name={agent.backend} size="chip" />
      </Stack>
      {#if agent.description !== ""}
        <Text size="xs" tone="di" lineHeight="1.3" truncate>{agent.description}</Text>
      {/if}
    </Stack>
  </Stack>
  <Text size="xs" tone="di" lineHeight="1.45" paddingCss="var(--space-3) 0 0 calc(var(--size-26) + var(--space-8))">{activity}</Text>
</ListItem>
