<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Switch, Text } from "../lib/ui";
import type { BotIdentity, Gateway } from "../model/agentProfile";
import BotRow from "./BotRow.svelte";

interface Props {
  name: string;
  gateway: Gateway;
  label: string;
  identity: BotIdentity | null;
  reply: string;
  savedReply: string;
  onlink: () => void;
  onreply: (reply: string) => void;
}

let { name, gateway, label, identity, reply, savedReply, onlink, onreply }: Props = $props();

const silent = "never";
const presences: Readonly<Record<string, MessageKey>> = {
  mention: "agents.presence.mention",
  channels: "agents.presence.channels",
  [silent]: "agents.presence.never",
};

const { t } = useLocale();
const presence = $derived(presences[reply]);

function answer(on: boolean) {
  onreply(on ? (savedReply === silent ? "mention" : savedReply) : silent);
}
</script>

<BotRow gateway={gateway.kind}>
  {#snippet title()}
    {#if !gateway.linked}
      <Text size="md" tone="mu" lineHeight="1.25">{label}</Text>
    {:else}
      <Text size="md" tone="fg" lineHeight="1.25" truncate>
        {identity === null ? label : `@${identity.handle}`}
        {#if identity !== null && identity.place !== ""}
          <Text size="md" tone="di" lineHeight="1.25">{identity.place}</Text>
        {/if}
      </Text>
    {/if}
  {/snippet}
  {#snippet note()}
    {#if !gateway.linked}
      <Text size="xs" tone="di" lineHeight="1.25">{t("agents.presence.unlinked")}</Text>
    {:else if presence !== undefined}
      <Text size="xs" tone="di" lineHeight="1.25">{t(presence)}</Text>
    {/if}
  {/snippet}
  {#if gateway.linked}
    <Switch bind:checked={() => reply !== silent, answer} label={t("agents.presence.label", { gateway: label, name })} />
  {:else}
    <Button variant="ghost" size="sm" loose onclick={onlink}>{t("agents.side.link")}</Button>
  {/if}
</BotRow>
