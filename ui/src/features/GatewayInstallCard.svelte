<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, LogoTile, Monogram, Stack, SvgMark, Text } from "../lib/ui";
import { brandInitial } from "../model/agents";
import type { InstallableGateway } from "../model/gatewayBoard";

interface Props {
  gateways: readonly InstallableGateway[];
  oninstall: (gateway: InstallableGateway) => void;
}

let { gateways, oninstall }: Props = $props();

const { t } = useLocale();
</script>

<Card bare clip fid="gateway-install">
  {#each gateways as gateway, index (gateway.name)}
    <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-10) var(--space-14)" divided={index > 0}>
      <LogoTile size={28}>
        {#if gateway.mark === null}
          <Monogram letter={brandInitial(gateway.displayName)} size="mini" />
        {:else}
          <SvgMark svg={gateway.mark} size={15} />
        {/if}
      </LogoTile>
      <Stack direction="column" grow basisCss="0" minWidthCss="0">
        <Text weight={500} tone="fg">{gateway.displayName}</Text>
        <Text fontSize="var(--fs-11-5)" tone="di">{gateway.summary}</Text>
      </Stack>
      <Button variant="outline" size="sm" label={t("gateways.installNamed", { name: gateway.displayName })} onclick={() => oninstall(gateway)}>{t("gateways.install")}</Button>
    </Stack>
  {/each}
</Card>
