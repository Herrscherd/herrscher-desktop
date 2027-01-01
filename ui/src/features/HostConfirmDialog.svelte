<script lang="ts">
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Spacer, Text } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

interface Props {
  action: "provision" | "remove";
  host: string;
  frozen: boolean;
  failure: Failure | null;
  onconfirm: () => void;
  onclose: () => void;
}

let { action, host, frozen, failure, onconfirm, onclose }: Props = $props();

const { t } = useLocale();
</script>

<Dialog compact title={t(`hosts.confirm.${action}`, { name: host })} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Text as="p" size="sm" tone="mu">{t(`hosts.action.${action}Hint`)}</Text>
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("hosts.add.cancel")}</Button>
    <Spacer />
    <Button variant={action === "remove" ? "danger" : "primary"} size="sm" disabled={frozen} onclick={onconfirm}>{t(`hosts.action.${action}`)}</Button>
  {/snippet}
</Dialog>
