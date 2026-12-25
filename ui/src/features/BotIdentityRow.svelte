<script lang="ts">
import { useLocale } from "../i18n/context";
import { LogoTile, Stack, Switch, Text } from "../lib/ui";
import { type BotIdentity, gatewayLabel } from "../model/agentProfile";
import BrandMark from "./BrandMark.svelte";

interface Props {
  identity: BotIdentity;
  pushed: boolean;
  disabled: boolean;
  onpush: (on: boolean) => void;
}

let { identity, pushed, disabled, onpush }: Props = $props();

const { t } = useLocale();
const gateway = $derived(gatewayLabel(identity.gateway));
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
  <Switch bind:checked={() => pushed, onpush} label={t("agents.side.pushLabel", { gateway })} {disabled} />
</Stack>
