<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Icon, Progress, Spacer, Stack, Text } from "../lib/ui";
import type { Session } from "../model/sessions";
import { statusIconTone, statusLook } from "./status";

interface Props {
  session: Session;
  subagents: Session[];
}

let { session, subagents }: Props = $props();

const { t } = useLocale();
const usage = $derived(session.usage);
const contextRatio = $derived(usage && usage.tokenCap > 0 ? usage.tokensIn / usage.tokenCap : null);
const contextPercent = $derived(contextRatio === null ? 0 : Math.round(contextRatio * 100));
</script>

<Stack gap={2} gutter>
{#if subagents.length > 0}
  <Stack direction="row" align="center" gap={2}>
    <Icon glyph={Bot} size={12} tone="agent" />
    <Text size="xs" tone="mu">
      {subagents.length === 1 ? t("subagents.one", { count: 1 }) : t("subagents.many", { count: subagents.length })}
    </Text>
    {#each subagents as subagent (subagent.name)}
      <Icon glyph={statusLook[subagent.status].glyph} size={12} tone={statusIconTone(subagent.status)} />
      <Text size="xs" tone="di" truncate>{subagent.task === "" ? subagent.name : subagent.task}</Text>
    {/each}
    <Spacer />
  </Stack>
{/if}
{#if contextRatio !== null}
  <Stack direction="row" align="center" gap={2}>
    <Text size="xs" tone="di" numeric>{t("composer.context", { percent: contextPercent })}</Text>
    <Spacer />
    <Progress value={contextRatio} label={t("composer.context", { percent: contextPercent })} fill="info" />
  </Stack>
{/if}
</Stack>
