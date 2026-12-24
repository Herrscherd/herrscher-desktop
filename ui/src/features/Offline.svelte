<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, Column, EmptyState, Play, Preformatted, RotateCw, Unplug } from "../lib/ui";
import { failureDetail, failureLead } from "../model/failure";
import { formatSeconds } from "../model/format";
import { retriesAutomatically } from "../model/reconnect";
import type { Outage } from "../model/workspace.svelte";
import { canStartDaemon } from "./startable";

interface Props {
  outage: Outage;
  now: number;
  onretry: () => void;
  onstart: () => void;
}

let { outage, now, onretry, onstart }: Props = $props();

const { language, t } = useLocale();
let diagnosing = $state(false);
const automatic = $derived(retriesAutomatically(outage.failure.code));
const countdown = $derived(
  outage.retrying ? t("daemon.retrying") : t("daemon.retryIn", { delay: formatSeconds(language, outage.retryAt - now) }),
);
</script>

<EmptyState
  glyph={Unplug}
  tone="err"
  title={t("daemon.offline")}
  description={automatic ? `${failureLead(outage.failure, t)} ${countdown}` : failureLead(outage.failure, t)}
>
  {#snippet actions()}
    {#if canStartDaemon(outage.failure.code)}
      <Button variant="primary" icon={Play} onclick={onstart}>{t("daemon.start")}</Button>
    {/if}
    <Button variant="outline" icon={RotateCw} disabled={outage.retrying} onclick={onretry}>{t("daemon.retry")}</Button>
    <Button
      variant="ghost"
      onclick={() => {
        diagnosing = !diagnosing;
      }}>{t("daemon.diagnostic")}</Button
    >
  {/snippet}
</EmptyState>
{#if diagnosing}
  <Column width={560}>
    <Card>
      <Preformatted text={failureDetail(outage.failure, t)} />
    </Card>
  </Column>
{/if}
