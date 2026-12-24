<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, Stack, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { identityLabel, noticeLook, stateChipTone, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";
import BrandMark from "./BrandMark.svelte";
import DaemonSection from "./DaemonSection.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";

interface Props {
  health: HealthSource;
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
const gateways = daemonResource(() => health.readGatewayChecks(language), { online: () => daemonOnline });
</script>

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("gateways.title")}</Text>
    <Text size="md" tone="mu" width="min(560px, 100%)">{t("gateways.intro")}</Text>
  </Stack>
  <DaemonSection
    resource={gateways}
    loadingKey="gateways.loading"
    offlineKey="gateways.offline"
    staleKey="gateways.stale"
    emptyKey="gateways.none"
    isEmpty={(list) => list.length === 0}
  >
    {#snippet content(list)}
      {#if list.length > 0}
        <Card bare>
          {#each list as gateway (gateway.name)}
            {@const look = stateLook(gateway.state)}
            {@const screen = registry.gatewaySettings(gateway.name)}
            <Stack direction="column" gap={0}>
              <Stack direction="row" gap={3} align="center" paddingCss="var(--space-12) var(--space-14)">
                <BrandMark name={gateway.name} size="md" letters={2} />
                <Stack direction="column" gap={0} grow>
                  <Stack direction="row" gap={2} align="center">
                    <Text weight={500} tone="fg">{identityLabel(gateway, t)}</Text>
                    <Chip tone={stateChipTone(look.tone)}>{t(look.key)}</Chip>
                  </Stack>
                  {#if gateway.detail !== null}
                    {@const detail = noticeLook(gateway.detail)}
                    <Text size="xs" tone="di">{t(detail.key, detail.params)}</Text>
                  {/if}
                  {#if gateway.account !== ""}
                    <Text size="xs" tone="di" mono>{gateway.account}</Text>
                  {/if}
                </Stack>
                {#if screen !== null}
                  <Button variant="outline" size="sm" onclick={() => registry.open(screen.route)}>{t("gateways.settings")}</Button>
                {/if}
              </Stack>
              {#if screen !== null}
                <Card label={t("gateways.settingsOf", { name: identityLabel(gateway, t) })} bare>
                  <BlockScreen kind={screen.kind} root={screen.root} params={{}} {registry} />
                  <PluginSettingsForm kind={screen.kind} keys={screen.settings} {daemonOnline} />
                </Card>
              {/if}
            </Stack>
          {/each}
        </Card>
      {/if}
    {/snippet}
  </DaemonSection>
</Stack>
