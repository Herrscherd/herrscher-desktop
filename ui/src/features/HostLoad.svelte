<script lang="ts">
import { useLocale } from "../i18n/context";
import { Progress, Stack, Text } from "../lib/ui";
import { cpuPercent, type HostRow, hostStanding, isHostAsleep, memoryUsageText, memoryUsedPercent } from "../model/hosts";

interface Props {
  host: HostRow;
  daemonOnline: boolean;
}

let { host, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const asleep = $derived(isHostAsleep(host));
const measured = $derived(hostStanding(host, daemonOnline).up);
const cpu = $derived(measured ? cpuPercent(host) : null);
const memory = $derived(measured ? memoryUsedPercent(host) : null);
const memoryUsage = $derived(memoryUsageText(host, language));
const asleepLines = $derived(
  [
    host.startSeconds === null ? "" : t("hosts.startsIn", { seconds: host.startSeconds }),
    host.disposable ? t("hosts.disposable") : "",
  ].filter((line) => line !== ""),
);
</script>

{#snippet meter(percent: number, name: string, text: string)}
  <Stack direction="row" gapCss="var(--space-8)" align="center">
    <Progress value={percent / 100} label={name} fill="quiet" grow />
    <Stack direction="row" justify="end" minWidthCss="var(--size-62)">
      <Text size="xs" tone="mu" numeric wrap="nowrap">{text}</Text>
    </Stack>
  </Stack>
{/snippet}

<Stack gapCss="var(--space-5)" fid={`host-load-${host.name}`}>
  {#if asleep && asleepLines.length > 0}
    {#each asleepLines as line (line)}
      <Text size="xs" tone="di">{line}</Text>
    {/each}
  {:else if cpu === null && memory === null}
    <Text size="xs" tone="di">{t("hosts.noLoad")}</Text>
  {:else}
    {#if cpu !== null}
      {@render meter(cpu, t("fleet.hosts.cpuMeter"), t("move.cpu", { percent: cpu }))}
    {/if}
    {#if memory !== null && memoryUsage !== null}
      {@render meter(memory, t("fleet.hosts.ramMeter"), memoryUsage)}
    {/if}
  {/if}
</Stack>
