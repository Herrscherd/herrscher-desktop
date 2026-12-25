<script lang="ts">
import { useLocale } from "../i18n/context";
import { Stack, Text } from "../lib/ui";
import { daemonFacts, type HealthDaemon } from "../model/health";

interface Props {
  daemon: HealthDaemon;
}

let { daemon }: Props = $props();

const { t } = useLocale();
</script>

{#each daemonFacts(daemon) as fact (fact.label)}
  <Stack direction="row" gapCss="var(--space-4)" align="center" fid={fact.label}>
    <Text size="sm" tone="di">{t("health.field", { label: t(fact.label) })}</Text>
    <Text size="sm" tone="tx" mono wrap="anywhere">{fact.value}</Text>
  </Stack>
{/each}
