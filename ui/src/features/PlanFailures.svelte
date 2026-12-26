<script lang="ts">
import { useLocale } from "../i18n/context";
import { Notice } from "../lib/ui";
import type { PlanOutcome } from "../model/agentCreation";
import { failureDetail, failureLead } from "../model/failure";
import { displayLine } from "../verbs/call";

interface Props {
  outcome: PlanOutcome;
  notCreated: string;
  partial: string;
}

let { outcome, notCreated, partial }: Props = $props();

const { t } = useLocale();
</script>

{#each outcome.failures as { call, failure } (call)}
  <Notice
    lead={outcome.created ? partial : failure.code === "command_refused" ? notCreated : failureLead(failure, t)}
    detail={outcome.created ? t("agents.create.refusedSetting", { command: displayLine(call), reason: failureDetail(failure, t) }) : failureDetail(failure, t)}
  />
{/each}
