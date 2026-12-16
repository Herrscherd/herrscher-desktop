<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import type { GatewayCheck } from "../model/gateways";
import { identityLabel, noticeLook, stateChipTone, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";
import BrandMark from "./BrandMark.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";

interface Props {
  health: HealthSource;
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
let gateways = $state<Reading<GatewayCheck[]> | null>(null);
let lastRead = $state<number | null>(null);
const startRead = latestRequests();

const loaded = $derived(gateways?.ok ? gateways.value : []);

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(
    startRead,
    () => health.readGatewayChecks(language),
    (next) => {
      gateways = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

</script>

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("gateways.title")}</Text>
    <Text size="md" tone="mu" width="min(560px, 100%)">{t("gateways.intro")}</Text>
  </Stack>
  {#if !daemonOnline && lastRead !== null}
    <Notice lead={t("gateways.stale")} />
  {/if}

  {#if gateways === null}
    <Text tone="di">{daemonOnline ? t("gateways.loading") : t("gateways.offline")}</Text>
  {:else if !gateways.ok}
    <Notice
      lead={failureLead(gateways.failure, t)}
      detail={failureDetail(gateways.failure, t)}
    />
  {:else}
    {#if loaded.length === 0}
      <Text tone="di">{t("gateways.none")}</Text>
    {:else}
      <Card bare>
        {#each loaded as gateway (gateway.name)}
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
                <PluginSettingsForm kind={screen.kind} keys={screen.settings} />
              </Card>
            {/if}
          </Stack>
        {/each}
      </Card>
    {/if}
  {/if}
</Stack>
