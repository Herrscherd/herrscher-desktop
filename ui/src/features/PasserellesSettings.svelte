<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Chip, Monogram, Notice, SettingRow, Stack, Text } from "../lib/ui";
import { loadGatewayChecks } from "../model/creation";
import { defaultGateways, type GatewayCheck } from "../model/gateways";
import { noticeLook, stateLook } from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import BlockScreen from "./BlockScreen.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";

interface Props {
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline }: Props = $props();

const { language, t } = useLocale();
let gateways = $state<Reading<GatewayCheck[]> | null>(null);
let lastRead = $state<number | null>(null);
const startRead = latestRequests();

const loaded = $derived(gateways?.ok ? gateways.value : []);
const defaults = $derived(defaultGateways(loaded));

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
    () => loadGatewayChecks(language),
    (next) => {
      gateways = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

function chipTone(tone: "ok" | "warn" | "err" | "idle"): "ok" | "warn" | "err" | "neutral" {
  return tone === "idle" ? "neutral" : tone;
}
</script>

{#snippet defaultControl()}
  {#if defaults.length === 0}
    <Text size="sm" tone="di">{t("gateways.default.none")}</Text>
  {:else}
    <Stack direction="row" gap={1} wrap>
      {#each defaults as gateway (gateway.name)}
        <Chip>{gateway.name}</Chip>
      {/each}
    </Stack>
  {/if}
{/snippet}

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
      lead={t(`failure.${gateways.failure.code}`)}
      detail={gateways.failure.detail === "" ? t("daemon.noDetail") : gateways.failure.detail}
    />
  {:else}
    <Card bare>
      <SettingRow title={t("gateways.default.label")} description={t("gateways.default.hint")} control={defaultControl} />
    </Card>
    {#if loaded.length === 0}
      <Text tone="di">{t("gateways.none")}</Text>
    {:else}
      <Card bare>
        {#each loaded as gateway (gateway.name)}
          {@const look = stateLook(gateway.state)}
          {@const screen = registry.settingsScreen(gateway.name)}
          <Stack direction="column" gap={0}>
            <Stack direction="row" gap={3} align="center" paddingCss="12px 14px">
              <Monogram letter={gateway.name.slice(0, 2).toLocaleUpperCase(language)} size="md" tone="tile" />
              <Stack direction="column" gap={0} grow>
                <Stack direction="row" gap={2} align="center">
                  <Text weight={500} tone="fg">{gateway.name}</Text>
                  <Chip tone={chipTone(look.tone)}>{t(look.key)}</Chip>
                  {#if gateway.isDefault}
                    <Text size="xs" tone="di">{t("health.default")}</Text>
                  {/if}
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
                <Button variant="outline" size="sm" onclick={() => registry.open(settingsRoute(gateway.name))}>{t("gateways.settings")}</Button>
              {/if}
            </Stack>
            {#if screen !== null}
              <Card label={t("gateways.settingsOf", { name: gateway.name })} bare>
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
