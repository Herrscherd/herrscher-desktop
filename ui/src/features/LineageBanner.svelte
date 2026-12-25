<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Spacer, Stack, Text } from "../lib/ui";
import { type Session, titleOf } from "../model/sessions";
import { vendorNames } from "../model/vendors";

interface Props {
  ancestors: Session[];
  onopen: (name: string) => void;
}

let { ancestors, onopen }: Props = $props();
const { t } = useLocale();
const vendorName = vendorNames();
const parent = $derived(ancestors.at(-1));
</script>

{#if parent !== undefined}
  <Card label={t("lineage.label")}>
    <Stack direction="row" align="center" gap={2} grow>
      <Text size="md" tone="tx">{t("lineage.launchedFrom", { agent: parent.agent === "" ? t("session.noAgent") : vendorName(parent.agent), title: titleOf(parent) })}</Text>
      <Spacer />
      <Button variant="secondary" size="sm" onclick={() => onopen(parent.name)}>{t("lineage.bringBack")}</Button>
    </Stack>
  </Card>
{/if}
