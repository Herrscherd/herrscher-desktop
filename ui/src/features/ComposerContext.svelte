<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Icon, Progress, Spacer, Stack, Text } from "../lib/ui";
import { type Session, statusTone } from "../model/sessions";
import { statusLook } from "./status";

interface Props {
  session: Session;
  subagents: Session[];
  contextRatio: number | null;
}

let { subagents, contextRatio }: Props = $props();

const { t } = useLocale();
const contextPercent = $derived(contextRatio === null ? 0 : Math.round(contextRatio * 100));
const contextLabel = $derived(t("composer.contextGauge", { percent: contextPercent }));
</script>

<Stack gutter>
{#if subagents.length > 0 || contextRatio !== null}
  <Stack direction="row" align="center" gap={2}>
    {#if subagents.length > 0}
      <Icon glyph={Bot} size={12} tone="agent" />
      <Text size="xs" tone="mu">
        {subagents.length === 1 ? t("subagents.one", { count: 1 }) : t("subagents.many", { count: subagents.length })}
      </Text>
      {#each subagents as subagent (subagent.name)}
        <Icon glyph={statusLook[subagent.status].glyph} size={12} tone={statusTone(subagent.status)} />
        <Text size="xs" tone="di" truncate>{subagent.task === "" ? subagent.name : subagent.task}</Text>
      {/each}
    {/if}
    <Spacer />
    {#if contextRatio !== null}
      <Text size="xs" tone="di" numeric>{contextLabel}</Text>
      <Progress value={contextRatio} label={contextLabel} fill="mu" decorative />
    {/if}
  </Stack>
{/if}
</Stack>
