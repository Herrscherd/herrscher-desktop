<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Chip, RuledList, Stack, Text } from "../lib/ui";
import { soulChange } from "../model/agentSoul";
import {
  type AgentStudio,
  parseSoulHistory,
  type SoulVersion,
  soulHistoryCall,
} from "../model/agentStudio";
import { daemonResource } from "../model/daemonResource.svelte";
import { shortDate } from "../model/time";
import { pluginRead } from "../verbs/call";
import TabState from "./TabState.svelte";

interface Props {
  name: string;
  current: string;
  studio: AgentStudio;
  online: boolean;
  onrestore: (soul: string) => void;
}

let { name, current, studio, online, onrestore }: Props = $props();

const { language, t } = useLocale();
const kept = $derived(studio.announced.has("soulHistory"));
const versions = daemonResource(() => pluginRead(soulHistoryCall(name), language, parseSoulHistory), {
  online: () => online && kept,
  key: () => name,
});

function dateOf(version: SoulVersion): string {
  return shortDate(version.createdAt, language) ?? version.createdAt;
}
</script>

{#if !kept}
  <TabState message={t("agents.soul.historyUnavailable")} />
{:else if versions.value !== null && versions.value.length === 0}
  <TabState message={t("agents.soul.historyEmpty")} />
{:else if versions.value !== null}
  <Stack direction="column" paddingCss="var(--space-4) var(--space-14)">
    <RuledList label={t("agents.soul.historyLabel", { name })} items={versions.value} itemKey={(version) => version.createdAt}>
      {#snippet item(version)}
        {@const count = soulChange(version.soul, current).count}
        <Stack direction="row" align="center" gap={2}>
          <Text size="sm" tone="fg">{dateOf(version)}</Text>
          <Stack direction="row" align="center" grow>
            <Chip size="xs">
              {count === 0 ? t("agents.soul.historySame") : t(count === 1 ? "agents.soul.historyGap.one" : "agents.soul.historyGap.many", { count })}
            </Chip>
          </Stack>
          <Button variant="ghost" size="sm" loose disabled={count === 0} onclick={() => onrestore(version.soul)}>{t("agents.soul.historyRestore")}</Button>
        </Stack>
      {/snippet}
    </RuledList>
  </Stack>
{:else if versions.failure !== null}
  <TabState failure={versions.failure} onretry={() => void versions.reload()} />
{:else}
  <TabState message={t(online ? "agents.soul.historyLoading" : "agents.offline")} />
{/if}
