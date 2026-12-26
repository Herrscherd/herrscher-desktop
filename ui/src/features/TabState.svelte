<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Notice, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

type Props =
  | { message: string; failure?: never; onretry?: never }
  | { failure: Failure; message?: never; onretry?: () => void };

let { message, failure, onretry }: Props = $props();

const { t } = useLocale();
</script>

<Stack direction="column" gap={2} paddingCss="var(--space-16) var(--space-20)">
  {#if failure === undefined}
    <Text tone="di" fid="agent-tab-message">{message}</Text>
  {:else}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {#if onretry !== undefined}
      <Stack direction="row">
        <Button variant="secondary" size="sm" loose onclick={onretry}>{t("daemon.retry")}</Button>
      </Stack>
    {/if}
  {/if}
</Stack>
