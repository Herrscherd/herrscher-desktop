<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Notice } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

interface Props {
  failure: Failure | null;
}

let { failure }: Props = $props();

const { t } = useLocale();
</script>

{#if failure !== null}
  <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
{/if}
