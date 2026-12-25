<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { LogoTile, Stack, Switch, Text } from "../lib/ui";
import { type BotIdentity, gatewayLabel } from "../model/agentProfile";
import { botIdentityCall } from "../model/agentStudio";
import { pluginAct } from "../verbs/call";
import BrandMark from "./BrandMark.svelte";
import FailureNotice from "./FailureNotice.svelte";

interface Props {
  name: string;
  identity: BotIdentity;
  onsaved: () => void;
}

let { name, identity, onsaved }: Props = $props();

const { language, t } = useLocale();
let failure = $state<Failure | null>(null);
let busy = $state(false);
const gateway = $derived(gatewayLabel(identity.gateway));

async function push(on: boolean) {
  busy = true;
  failure = await pluginAct(botIdentityCall(name, identity.gateway, on), language);
  busy = false;
  if (failure === null) {
    onsaved();
  }
}
</script>

<Stack direction="row" align="center" gap={2} minHeight="var(--size-36)">
  <LogoTile size={26}><BrandMark name={identity.gateway} size="mini" /></LogoTile>
  <Stack direction="column" grow>
    <Text size="md" tone="mu" lineHeight="1.3">{t("agents.side.push", { handle: identity.handle })}</Text>
    {#if identity.renamesPerHour !== null}
      <Text size="xs" tone="di" lineHeight="1.3">
        {t(identity.renamesPerHour === 1 ? "agents.side.renames.one" : "agents.side.renames.many", { gateway, count: identity.renamesPerHour })}
      </Text>
    {/if}
  </Stack>
  <Switch bind:checked={() => identity.push, (on) => void push(on)} label={t("agents.side.pushLabel", { gateway })} disabled={busy} />
</Stack>
<FailureNotice {failure} />
