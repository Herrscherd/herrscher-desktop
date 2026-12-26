<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, DashedNote, type MenuAction, Plus, RefreshCw, Settings, Stack } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { failureText } from "../model/failure";
import {
  allowChatCall,
  askCall,
  deviceAccessCall,
  type GatewayCapability,
  gatewayEnabledCall,
  type InstallableGateway,
  loadGatewayBoard,
  placeFlowCall,
  surfacesCall,
} from "../model/gatewayBoard";
import type { HealthSource } from "../model/health.svelte";
import type { Registry } from "../model/registry.svelte";
import { SettingsWrite } from "../model/settingsWrite.svelte";
import { type PluginCall, pluginAct } from "../verbs/call";
import DaemonSection from "./DaemonSection.svelte";
import GatewayBuiltinCard from "./GatewayBuiltinCard.svelte";
import GatewayCard from "./GatewayCard.svelte";
import GatewayDefaultsCard from "./GatewayDefaultsCard.svelte";
import GatewayInstallCard from "./GatewayInstallCard.svelte";
import GatewayInstallDialog from "./GatewayInstallDialog.svelte";
import SettingsPage from "./SettingsPage.svelte";

interface Props {
  health: HealthSource;
  registry: Registry;
  daemonOnline: boolean;
}

type WriteCapability = Exclude<GatewayCapability, "list">;

const defaultsCard = "defaults card";
const builtinCard = "builtin card";

let { registry, daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const board = daemonResource(() => loadGatewayBoard(health, language), { online: () => daemonOnline });
const write = new SettingsWrite(() => board.reload());
let refused = $state<{ card: string; text: string } | null>(null);
let installing = $state<{ gateway: InstallableGateway | null } | null>(null);
const frozen = $derived(!daemonOnline || write.busy !== null);

function refusalOf(card: string): string | null {
  return refused?.card === card ? refused.text : null;
}

async function send(card: string, capability: WriteCapability, call: PluginCall): Promise<boolean> {
  refused = null;
  if (board.value?.announced.has(capability) !== true) {
    refused = { card, text: t(`gateways.unwritable.${capability}`) };
    return false;
  }
  const done = await write.run(card, () => pluginAct(call, language));
  if (write.failure !== null) {
    refused = { card, text: failureText(write.failure, t) };
  }
  return done;
}

function actionsOf(name: string): MenuAction[] {
  const screen = registry.gatewaySettings(name);
  return [
    ...(screen === null ? [] : [{ label: t("gateways.settings"), glyph: Settings, onselect: () => registry.open(screen.route) }]),
    { label: t("gateways.refresh"), glyph: RefreshCw, onselect: () => void board.reload() },
  ];
}

function redetect() {
  installing = null;
  void board.reload();
}
</script>

<SettingsPage title={t("gateways.title")} description={t("gateways.intro")} tight gapCss="var(--space-16)">
  {#snippet actions()}
    <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} onclick={() => { installing = { gateway: null }; }}>{t("gateways.add")}</Button>
  {/snippet}
  <DaemonSection resource={board} loadingKey="gateways.loading" offlineKey="gateways.offline" staleKey="gateways.stale" lineSize="sm">
    {#snippet content(loaded)}
      <Stack direction="column" gapCss="var(--space-8)">
        <GatewayDefaultsCard
          defaults={loaded.defaults}
          gateways={loaded.gateways}
          {frozen}
          refusal={refusalOf(defaultsCard)}
          onsurfaces={(surfaces) => void send(defaultsCard, "defaults", surfacesCall(surfaces))}
          onask={(ask) => void send(defaultsCard, "defaults", askCall(ask))}
        />
        {#each loaded.gateways as gateway (gateway.name)}
          <GatewayCard
            {gateway}
            projects={loaded.projects}
            actions={actionsOf(gateway.name)}
            {frozen}
            refusal={refusalOf(gateway.name)}
            onenabled={(enabled) => void send(gateway.name, "set", gatewayEnabledCall(gateway.name, enabled))}
            onflow={(project, flow, on) => void send(gateway.name, "place", placeFlowCall(gateway.name, project, flow, on))}
            onallow={(chat) => send(gateway.name, "allow", allowChatCall(gateway.name, chat))}
          />
        {:else}
          <DashedNote>{t("gateways.none")}</DashedNote>
        {/each}
        <GatewayBuiltinCard
          access={loaded.access}
          phones={loaded.phones}
          {frozen}
          refusal={refusalOf(builtinCard)}
          onaccess={(enabled) => void send(builtinCard, "access", deviceAccessCall(enabled))}
        />
        {#if loaded.installable.length > 0}
          <GatewayInstallCard gateways={loaded.installable} oninstall={(gateway) => { installing = { gateway }; }} />
        {/if}
      </Stack>
    {/snippet}
  </DaemonSection>
</SettingsPage>

{#if installing !== null}
  <GatewayInstallDialog gateway={installing.gateway} onredetect={redetect} onclose={() => { installing = null; }} />
{/if}
