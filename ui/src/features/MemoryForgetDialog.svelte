<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Spacer, Stack, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

interface Props {
  title: string;
  frozen: boolean;
  failure: Failure | null;
  onconfirm: () => void;
  onclose: () => void;
}

let { title, frozen, failure, onconfirm, onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog compact title={t("memory.forget.title")} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)">
    <Text as="p" size="sm" tone="mu" wrap="words">{t("memory.forget.what", { title })}</Text>
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("hosts.add.cancel")}</Button>
    <Spacer />
    <Button variant="danger" size="sm" disabled={frozen} onclick={onconfirm}>{t("memory.action.forget")}</Button>
  {/snippet}
</Dialog>
