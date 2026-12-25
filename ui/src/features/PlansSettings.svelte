<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Progress, SettingRow, Stack, Text } from "../lib/ui";
import { loadUsageLimits } from "../model/creation";
import { daemonResource } from "../model/daemonResource.svelte";
import type { HealthSource } from "../model/health.svelte";
import { type AccountLimits, accountTitleOf, limitsView, maxUsedPercent, percentText, quotaRatio } from "../model/providers";
import ResourcePage from "./ResourcePage.svelte";

interface Props {
  health: HealthSource;
  daemonOnline: boolean;
}

let { health, daemonOnline }: Props = $props();

const { language, t } = useLocale();
const plans = daemonResource(() => loadUsageLimits(language), { online: () => daemonOnline });

function planTitle(entry: AccountLimits): string {
  return [health.vendorName(entry.vendor), accountTitleOf(entry)].filter((part) => part !== "").join(", ");
}

function windowsText(entry: AccountLimits): string {
  const view = limitsView(entry, language);
  if (view.kind === "unread") {
    return t(view.key);
  }
  if (view.kind === "none") {
    return t("plans.noLimit");
  }
  return view.lines
    .map((line) => {
      const name = [t(line.window), line.scope].filter((part) => part !== "").join(" ");
      return line.resets === null
        ? t("plans.window", { window: name, percent: line.percent })
        : t("plans.windowReset", { window: name, percent: line.percent, time: line.resets });
    })
    .join(" ");
}
</script>

<ResourcePage
  title={t("settings.nav.plans")}
  description={t("plans.description")}
  resource={plans}
  emptyKey="plans.none"
  isEmpty={(listed) => listed.length === 0}
>
  {#snippet content(listed)}
    <Card bare>
      {#each listed as entry, index (`${entry.vendor}:${entry.account}`)}
        {@const used = maxUsedPercent(entry)}
        <SettingRow title={planTitle(entry)} description={windowsText(entry)} divided={index > 0} wrap>
          {#snippet control()}
            <Stack direction="row" align="center" gapCss="var(--space-10)">
              {#if entry.plan !== ""}
                <Text size="sm" tone="mu">{entry.plan}</Text>
              {/if}
              {#if used !== null}
                <Progress decorative width={120} fill="mu" value={quotaRatio(used)} label={percentText(used, language)} />
                <Text size="sm" tone="di" numeric>{percentText(used, language)}</Text>
              {/if}
            </Stack>
          {/snippet}
        </SettingRow>
      {/each}
    </Card>
  {/snippet}
</ResourcePage>
