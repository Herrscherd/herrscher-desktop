<script lang="ts">
import { useLocale } from "../i18n/context";
import { Card, Text } from "../lib/ui";
import { detailOrNoDetail, failureLead } from "../model/failure";
import type { RefusedAction, SendNotice } from "../model/workspace.svelte";

interface Props {
  notice: SendNotice;
}

let { notice }: Props = $props();
const { t } = useLocale();

const refusalTitles = {
  interrupt: "composer.interruptRefused",
  editWaiting: "composer.editWaitingRefused",
  sendWaitingNow: "composer.sendWaitingNowRefused",
  revoke: "grant.revokeRefused",
  raiseCap: "cap.raiseRefused",
  switchEngine: "cap.switchRefused",
  stopHere: "cap.stopRefused",
} as const satisfies Record<RefusedAction, string>;
</script>

<Card tone="err">
  <Text size="md" weight={500} tone="fg">{t(notice.about === undefined ? "composer.refused" : refusalTitles[notice.about])}</Text>
  <Text size="md" tone="mu">
    {notice.kind === "refused" ? detailOrNoDetail(notice.reason, t) : failureLead(notice.failure, t)}
  </Text>
</Card>
