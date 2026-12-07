<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, ChevronRight, Icon, Spacer, Stack, Text } from "../lib/ui";
import { type Session, titleOf } from "../model/sessions";
import { clockOfDay } from "../model/time";

interface Props {
  session: Session;
  ancestors: Session[];
  onopen: (name: string) => void;
}

let { session, ancestors, onopen }: Props = $props();
const { language, t } = useLocale();
const parent = $derived(ancestors.at(-1));
const launchedAt = $derived(session.usage?.startedAt ?? null);
</script>

{#if parent !== undefined}
  <Card label={t("lineage.label")}>
    {#if launchedAt !== null && parent.agent !== ""}
      <Text size="xs" tone="di" numeric>
        {t("lineage.launchedBy", { agent: parent.agent, time: clockOfDay(launchedAt, language) })}
      </Text>
    {/if}
    <Stack direction="row" align="center" gap={2} grow>
      <Text size="xs" tone="di">{t("lineage.launchedIn")}</Text>
      {#each ancestors as ancestor (ancestor.name)}
        <Icon glyph={ChevronRight} size={12} tone="di" />
        <Button variant="ghost" size="sm" label={t("subagents.openNamed", { name: titleOf(ancestor) })} onclick={() => onopen(ancestor.name)}>
          {titleOf(ancestor)}
        </Button>
      {/each}
      <Spacer />
      <Button variant="secondary" size="sm" onclick={() => onopen(parent.name)}>{t("lineage.backToParent")}</Button>
    </Stack>
  </Card>
{/if}
