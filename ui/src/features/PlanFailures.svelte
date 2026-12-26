<script lang="ts">
import { useLocale } from "../i18n/context";
import { Notice } from "../lib/ui";
import type { PlanFailure, PlanOutcome } from "../model/agentCreation";
import { failureDetail, failureLead } from "../model/failure";
import { displayLine } from "../verbs/call";

interface Props {
  outcome: PlanOutcome;
  notCreated: string;
  partial: string;
}

let { outcome, notCreated, partial }: Props = $props();

const { t } = useLocale();

function refusedSetting({ call, failure }: PlanFailure): string {
  return t("agents.create.refusedSetting", { command: displayLine(call), reason: failureDetail(failure, t) });
}
</script>

{#if outcome.created && outcome.failures.length > 0}
  <Notice lead={partial} detail={outcome.failures.map(refusedSetting).join("\n")} />
{:else}
  {#each outcome.failures as { call, failure } (call)}
    <Notice lead={failure.code === "command_refused" ? notCreated : failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/each}
{/if}
