<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

type Props = { message: string; failure?: never } | { failure: Failure; message?: never };

let { message, failure }: Props = $props();

const { t } = useLocale();
</script>

<Stack direction="column" paddingCss="var(--space-16) var(--space-20)">
  {#if failure === undefined}
    <Text tone="di" fid="agent-tab-message">{message}</Text>
  {:else}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
</Stack>
