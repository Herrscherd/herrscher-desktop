<script lang="ts">
import { useLocale } from "../i18n/context";
import { ChannelHead, ChannelInput, ChannelRow, ChannelSide, RosterRow, ScrollArea, Stack, Text } from "../lib/ui";
import { agentColorOf, agentInkOf, channelMessages, channelRows, dotOf } from "../model/channel";
import type { Salon } from "../model/salon.svelte";
import type { Session } from "../model/sessions";

type SalonAgent = Pick<Session, "name" | "task" | "status">;

interface Props {
  salon: Salon;
  parent: string;
  agents: SalonAgent[];
  brand: string | null;
}

let { salon, parent, agents, brand }: Props = $props();
const { t } = useLocale();

const names = $derived(agents.map((agent) => agent.name));
const messages = $derived(channelMessages(channelRows(names, salon.transcripts, salon.arrivals), parent));
const active = $derived(agents.filter((agent) => salon.isWorking(agent.name)).length);

function letterOf(name: string): string {
  return name.charAt(0).toUpperCase();
}
</script>

<Stack direction="row" grow relative>
  <Stack direction="column" grow>
    <ChannelHead title={t("salon.channel")} description={t("salon.description")} />
    <ScrollArea label={t("salon.channel")} stickToEnd>
      <Stack direction="column" paddingCss="0 var(--space-20) var(--space-8)">
        {#each messages as message (message.key)}
          <ChannelRow
            name={message.name}
            letter={letterOf(message.name)}
            color={agentColorOf(message.name)}
            ink={agentInkOf(message.name)}
            principal={message.principal}
            mark={message.principal ? brand : null}
            badge={message.principal ? t("salon.principal") : ""}
            text={message.text}
          />
        {/each}
      </Stack>
    </ScrollArea>
    {#if active > 0}
      <Stack paddingCss="0 0 0 var(--space-44)">
        <Text size="xs" tone="di">{t("salon.typing")}</Text>
      </Stack>
    {/if}
    <ChannelInput label={t("salon.channel")} placeholder={t("salon.composer")} />
  </Stack>
  <ChannelSide title={t("salon.members")} count={String(agents.length)}>
    <Text size="xs" tone="di" numeric>{t("salon.active", { count: active })}</Text>
    {#each agents as agent (agent.name)}
      <RosterRow
        name={agent.name}
        letter={letterOf(agent.name)}
        color={agentColorOf(agent.name)}
        ink={agentInkOf(agent.name)}
        principal={agent.name === parent}
        mark={agent.name === parent ? brand : null}
        dot={dotOf(agent.status)}
        detail={agent.task}
      />
    {/each}
  </ChannelSide>
</Stack>
