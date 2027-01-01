<script lang="ts">
import type { Snippet } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Button, Dialog, Notice, Spacer, Stack } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";

interface Props {
  title: string;
  confirm: string;
  ready: boolean;
  danger?: boolean;
  failure: Failure | null;
  onconfirm: () => void;
  onclose: () => void;
  children: Snippet;
}

let { title, confirm, ready, danger = false, failure, onconfirm, onclose, children }: Props = $props();

const { t } = useLocale();
</script>

<Dialog compact {title} closeLabel={t("hosts.dialog.close")} {onclose}>
  <Stack gapCss="var(--space-12)" paddingCss="var(--space-8) 0 var(--space-12)">
    {@render children()}
    {#if failure !== null}
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    {/if}
  </Stack>
  {#snippet footer()}
    <Button variant="ghost" size="sm" onclick={onclose}>{t("hosts.add.cancel")}</Button>
    <Spacer />
    <Button variant={danger ? "danger" : "primary"} size="sm" disabled={!ready} onclick={onconfirm}>{confirm}</Button>
  {/snippet}
</Dialog>
