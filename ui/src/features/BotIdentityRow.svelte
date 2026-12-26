<script lang="ts">
import { useLocale } from "../i18n/context";
import { Switch, Text } from "../lib/ui";
import { type BotIdentity, gatewayLabel } from "../model/agentProfile";
import BotRow from "./BotRow.svelte";

interface Props {
  identity: BotIdentity;
  pushed: boolean;
  onpush: (on: boolean) => void;
}

let { identity, pushed, onpush }: Props = $props();

const { t } = useLocale();
const gateway = $derived(gatewayLabel(identity.gateway));
</script>

<BotRow gateway={identity.gateway}>
  {#snippet title()}
    <Text size="md" tone="mu" lineHeight="1.3">{t("agents.side.push", { handle: identity.handle })}</Text>
  {/snippet}
  {#snippet note()}
    {#if identity.renamesPerHour !== null}
      <Text size="xs" tone="di" lineHeight="1.3">
        {t(identity.renamesPerHour === 1 ? "agents.side.renames.one" : "agents.side.renames.many", { gateway, count: identity.renamesPerHour })}
      </Text>
    {/if}
  {/snippet}
  <Switch bind:checked={() => pushed, onpush} label={t("agents.side.pushLabel", { gateway })} />
</BotRow>
