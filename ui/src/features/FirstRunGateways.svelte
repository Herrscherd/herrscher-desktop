<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, LogoTile, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { gatewayIdentity, type ListedGateway, loadGatewayBoard } from "../model/gatewayBoard";
import { identityLabel, noticeLook, stateChipTone, stateLook } from "../model/health";
import type { Workspace } from "../model/workspace.svelte";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";

interface Props {
  workspace: Workspace;
  onsettings: () => void;
}

let { workspace, onsettings }: Props = $props();

const { language, t } = useLocale();
const board = daemonResource(() => loadGatewayBoard(workspace.health, language), { online: () => workspace.online });

function gatewayDetail(gateway: ListedGateway): string {
  if (gateway.state === "ok" || gateway.detail === null) {
    return gatewayIdentity(gateway);
  }
  const look = noticeLook(gateway.detail);
  return t(look.key, look.params);
}
</script>

<DaemonSection
  resource={board}
  loadingKey="daemon.checking"
  offlineKey="daemon.offline"
  staleKey="daemon.stale"
  emptyKey="firstRun.none.gateways"
  isEmpty={(loaded) => loaded.gateways.length === 0}
  emptyReplacesContent
>
  {#snippet content(loaded)}
    <Card bare clip label={t("firstRun.steps.gateways")}>
      {#each loaded.gateways as gateway, index (gateway.name)}
        {@const detail = gatewayDetail(gateway)}
        <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-10) var(--space-14)" divided={index > 0}>
          <LogoTile size={30}><BrandMark name={gateway.name} size="sm" /></LogoTile>
          <Stack grow basisCss="0" minWidthCss="0">
            <Text weight={500} tone="fg">{identityLabel(gateway)}</Text>
            {#if detail !== ""}
              <Text size="xs" tone="di" wrap="anywhere">{detail}</Text>
            {/if}
          </Stack>
          <Chip tone={stateChipTone(stateLook(gateway.state).tone)}>{t(`gateways.state.${gateway.state}`)}</Chip>
        </Stack>
      {/each}
    </Card>
  {/snippet}
</DaemonSection>
<Stack direction="row">
  <Button variant="outline" size="sm" onclick={onsettings}>{t("firstRun.gateways.open")}</Button>
</Stack>
