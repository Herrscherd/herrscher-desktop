<script lang="ts">
import { useLocale } from "../i18n/context";
import { Stack, Text } from "../lib/ui";
import { daemonCheck, interfaceChecks } from "../model/firstRun";
import { type HealthSnapshot, healthGroupLooks } from "../model/health";
import DaemonFacts from "./DaemonFacts.svelte";
import HealthCheckList from "./HealthCheckList.svelte";

interface Props {
  snapshot: HealthSnapshot;
}

let { snapshot }: Props = $props();

const { t } = useLocale();
const daemon = $derived(daemonCheck(snapshot));
const interfaces = $derived(interfaceChecks(snapshot));
</script>

{#if daemon === null}
  <Text tone="mu">{t("firstRun.daemon.missing")}</Text>
{:else}
  <HealthCheckList checks={[daemon]} />
{/if}
{#if interfaces.length > 0}
  <Stack gap={2}>
    <Text size="sm" tone="di">{t(healthGroupLooks.interfaces)}</Text>
    <HealthCheckList checks={interfaces} />
  </Stack>
{/if}
<Stack direction="row" gap={4} align="center" wrap>
  <DaemonFacts daemon={snapshot.daemon} />
</Stack>
