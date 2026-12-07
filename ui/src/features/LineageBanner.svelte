<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, ChevronRight, Icon, Spacer, Stack, Text } from "../lib/ui";
import { titleOf } from "../model/lineage";
import type { Session } from "../model/sessions";

interface Props {
  ancestors: Session[];
  onopen: (name: string) => void;
}

let { ancestors, onopen }: Props = $props();
const { t } = useLocale();
const parent = $derived(ancestors.at(-1));
</script>

{#if parent !== undefined}
  <Card label={t("lineage.label")}>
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
