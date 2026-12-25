<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Text } from "../lib/ui";
import { detailOrNoDetail, failureLead } from "../model/failure";
import type { SendNotice } from "../model/workspace.svelte";

interface Props {
  notice: SendNotice;
}

let { notice }: Props = $props();
const { t } = useLocale();
</script>

<Card tone="err">
  <Text size="md" weight={500} tone="fg">{t(notice.interrupt ? "composer.interruptRefused" : "composer.refused")}</Text>
  <Text size="md" tone="mu">
    {notice.kind === "refused" ? detailOrNoDetail(notice.reason, t) : failureLead(notice.failure, t)}
  </Text>
</Card>
